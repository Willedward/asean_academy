from pathlib import Path

import pytest
import yaml

WORKFLOWS = Path(__file__).parents[1] / ".github/workflows"
REQUIRED_CONDITIONS = (
    "github.event.workflow_run.event == 'push'",
    "github.event.workflow_run.head_repository.full_name == github.repository",
)


def workflow_run_jobs():
    for path in sorted(WORKFLOWS.glob("*.yml")):
        workflow = yaml.safe_load(path.read_text())
        # YAML 1.1 reads the bare key "on" as true.
        triggers = workflow.get("on", workflow.get(True)) or {}
        if "workflow_run" in triggers:
            for name, job in workflow["jobs"].items():
                yield pytest.param(job, id=f"{path.name}:{name}")


def test_a_workflow_run_deployment_exists():
    assert list(workflow_run_jobs())


@pytest.mark.parametrize("job", list(workflow_run_jobs()))
def test_workflow_run_jobs_only_run_for_pushes_to_this_repository(job):
    condition = " ".join(str(job.get("if", "")).split())
    for required in REQUIRED_CONDITIONS:
        assert required in condition


def load_workflow(name):
    workflow = yaml.safe_load((WORKFLOWS / name).read_text())
    return workflow, workflow.get("on", workflow.get(True))


def test_production_release_is_manual_and_gated_before_any_other_job():
    workflow, triggers = load_workflow("deploy-production.yml")
    assert set(triggers) == {"workflow_dispatch"}
    assert {"release_sha", "confirmation"} <= set(triggers["workflow_dispatch"]["inputs"])
    jobs = workflow["jobs"]
    assert "needs" not in jobs["authorize"]
    assert jobs["verify"]["needs"] == "authorize"
    assert jobs["release"]["needs"] == "verify"
    gate = jobs["authorize"]["steps"][0]["run"]
    for check in ("$ACTOR", "$TRIGGERING_ACTOR", "refs/heads/main", "$RELEASE_SHA", "deploy production"):
        assert check in gate


@pytest.mark.parametrize("name", ["deploy-production.yml", "deploy-staging.yml"])
def test_releases_import_all_content_that_readiness_requires(name):
    source = (WORKFLOWS / name).read_text()
    for command in (
        "catalogue-import-db",
        "course-import-db",
        "english-import-db",
        "diagnostic-import-db",
    ):
        assert source.count(f"question-bank {command}") == 2


@pytest.mark.parametrize("name", ["deploy-production.yml", "deploy-staging.yml"])
def test_releases_turn_on_the_economy_tutor_only(name):
    source = (WORKFLOWS / name).read_text()
    # The resolver writes the tutor settings, with hybrid and shadow routing always off.
    assert "scripts/tutor_deploy_settings.py" in source
    assert "vars.TUTOR_PROVIDER" in source
    assert '"$TUTOR_KEY_NAME=${!TUTOR_KEY_SOURCE}"' in source
    assert "HYBRID_ROUTING_ENABLED=true" not in source
    assert "HYBRID_ROUTING_SHADOW_ENABLED=true" not in source


@pytest.mark.parametrize("name", ["deploy-production.yml", "deploy-staging.yml"])
def test_releases_validate_the_tutor_before_changing_anything(name):
    source = (WORKFLOWS / name).read_text()
    resolver = source.index("scripts/tutor_deploy_settings.py")
    assert resolver < source.index("db push")
    assert resolver < source.index("variable set")


@pytest.mark.parametrize("name", ["deploy-production.yml", "deploy-staging.yml"])
def test_tutor_settings_loop_keeps_railway_off_its_input(name):
    source = (WORKFLOWS / name).read_text()
    # npx would otherwise read the settings file and silently end the loop early.
    loop = source[source.index("while IFS= read -r setting"):source.index('done < "$RUNNER_TEMP/tutor-settings"')]
    assert "</dev/null" in loop


@pytest.mark.parametrize("name", ["beta-release-readiness.yml", "deploy-staging.yml"])
def test_staging_secret_jobs_wait_for_an_owner_branch_gate(name):
    """Security audit M3 (Jan 2027): jobs holding the staging database secret run only after the gate."""
    workflow, _ = load_workflow(name)
    jobs = workflow["jobs"]
    assert "needs" not in jobs["authorize"]
    gate = "\n".join(step.get("run", "") for step in jobs["authorize"]["steps"])
    for check in ("$ACTOR", "$TRIGGERING_ACTOR", "refs/heads/main",
                  "refs/heads/feature/bulk-question-authoring-pipeline"):
        assert check in gate
    for job_name, job in jobs.items():
        if job_name != "authorize":
            needs = job.get("needs")
            assert "authorize" in ([needs] if isinstance(needs, str) else needs or []), job_name


def test_readiness_validates_inputs_and_keeps_them_out_of_scripts():
    source = (WORKFLOWS / "beta-release-readiness.yml").read_text()
    assert '"$COHORT_LABEL" =~ ^[a-z0-9-]{1,40}$' in source
    assert '"$COHORT_SIZE" =~ ^[0-9]{1,6}$' in source
    assert 'git merge-base --is-ancestor "$RELEASE_SHA" "$GITHUB_SHA"' in source
    workflow, _ = load_workflow("beta-release-readiness.yml")
    for job in workflow["jobs"].values():
        for step in job["steps"]:
            assert "${{" not in step.get("run", ""), step.get("name")
