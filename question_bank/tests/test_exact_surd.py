"""The exact_surd checker: exact answers with square roots and pi, whatever their form."""

import time

import pytest
from pydantic import ValidationError

from question_bank import checking
from question_bank.checking import check_answer
from question_bank.models import AlgebraicResponse


def exact(canonical, *, accepted=(), **overrides):
    fields = dict(
        type="algebraic_expression",
        comparison_mode="exact_surd",
        canonical_expression=canonical,
        canonical_latex=canonical,
        variables=[],
        domain_constraints=[],
        accepted_equivalents=list(accepted),
        checker_config={},
    )
    fields.update(overrides)
    return AlgebraicResponse(**fields)


def marked(spec, answer):
    result = check_answer(spec, answer)
    assert result["error"] is None, (answer, result)
    return result["correct"]


@pytest.mark.parametrize(
    "answer",
    [
        r"5\sqrt{2}",
        "5√2",
        "5 √ 2",
        "5sqrt(2)",
        "5 sqrt 2",
        "5SQRT(2)",
        "sqrt(50)",
        "sqrt50",
        "√50",
        "√(50)",
        "√(25*2)",
        "√(100/2)",
        "5*sqrt(2)",
        "5×√2",
        "10/sqrt(2)",
        "10÷√2",
        "√2*5",
        "(5)(√2)",
        "√2+√2+√2+√2+√2",
        "√8+√18",
        "50/√50",
        "√2^3+3√2",
        "√(√2500*2/2)*√2/√2*√2/√2",
    ],
)
def test_five_root_two_is_accepted_in_any_equal_form(answer):
    assert marked(exact(r"5\sqrt{2}"), answer)


@pytest.mark.parametrize(
    "answer",
    ["√3/2", "sqrt(3)/2", "(1/2)√3", "(√3)/2", "0.5√3", "3/(2√3)", "√(3/4)", "√0.75",
     r"\frac{\sqrt{3}}{2}", r"\frac{1}{2}\sqrt{3}", r"\dfrac{\sqrt3}{2}", "1/√(4/3)"],
)
def test_root_three_over_two_accepts_rationalised_and_unrationalised_forms(answer):
    assert marked(exact(r"\frac{\sqrt{3}}{2}"), answer)


@pytest.mark.parametrize(
    "answer", ["12π", "12pi", "12 Pi", "12*pi", "12\\pi", "π*12", "24π/2", "(6+6)π", "12π^1", "144π/12"]
)
def test_multiples_of_pi(answer):
    assert marked(exact(r"12\pi"), answer)


@pytest.mark.parametrize(
    "canonical, answer",
    [
        (r"3+2\sqrt{3}", "2√3+3"),
        (r"3+2\sqrt{3}", "3+√12"),
        (r"3+2\sqrt{3}", "(√3+1)^2-1"),
        (r"2+\sqrt{3}", "1/(2-√3)"),
        (r"\sqrt{6}", "√2√3"),
        (r"\sqrt{6}", "√2*√3"),
        (r"\sqrt{6}/3", "√2/√3"),
        (r"\sqrt{2}\pi", "π√2"),
        (r"\sqrt{2}\pi", "pi*sqrt(2)"),
        (r"4\pi^2", "(2π)²"),
        (r"\frac{9}{\pi}", "18/(2π)"),
        (r"\frac{\pi}{2}+1", "(π+2)/2"),
        ("6", "√36"),
        ("6", "√2*√18"),
        ("0", "√2-√2"),
        ("-3\\sqrt{5}", "-√45"),
        (r"\left(1+\sqrt{2}\right)^2", "3+2√2"),
    ],
)
def test_equal_exact_values_match(canonical, answer):
    assert marked(exact(canonical), answer)


@pytest.mark.parametrize(
    "canonical, answer",
    [
        (r"5\sqrt{2}", "7.071"),
        (r"5\sqrt{2}", "7.0710678118654755"),
        (r"5\sqrt{2}", "5√3"),
        (r"5\sqrt{2}", "√10"),
        (r"5\sqrt{2}", "50"),
        (r"5\sqrt{2}", "-5√2"),
        (r"5\sqrt{2}", "2√5"),
        (r"\frac{\sqrt{3}}{2}", "0.866"),
        (r"\frac{\sqrt{3}}{2}", "√(3/2)"),
        (r"\frac{\sqrt{3}}{2}", "2/√3"),
        (r"12\pi", "37.7"),
        (r"12\pi", "37.69911184307752"),
        (r"12\pi", "12"),
        (r"12\pi", "12π^2"),
        (r"12\pi", "6π"),
        (r"3+2\sqrt{3}", "5√3"),
        (r"3+2\sqrt{3}", "3+3√2"),
        (r"\sqrt{2}+\sqrt{3}", "√5"),
        ("2", "√2*√3"),
    ],
)
def test_different_values_and_decimal_approximations_are_incorrect(canonical, answer):
    assert not marked(exact(canonical), answer)


def test_accepted_equivalents_widen_the_answer():
    spec = exact(r"2\sqrt{3}", accepted=["-2√3"])

    assert marked(spec, "√12")
    assert marked(spec, "-√12")
    assert not marked(spec, "√3")


@pytest.mark.parametrize(
    "answer, message",
    [
        ("5x", checking.EXACT_MESSAGE),
        ("5√2 cm", checking.EXACT_MESSAGE),
        ("e", checking.EXACT_MESSAGE),
        ("pie", checking.EXACT_MESSAGE),
        ("√", checking.EXACT_MESSAGE),
        ("5√-2", checking.EXACT_MESSAGE),
        (r"\sqrt[3]{8}", checking.ROOT_INDEX_MESSAGE),
        ("sqrt[3](8)", checking.ROOT_INDEX_MESSAGE),
        ("√(-4)", checking.NEGATIVE_ROOT_MESSAGE),
        ("√(2-3)", checking.NEGATIVE_ROOT_MESSAGE),
        ("√(√2)", checking.ROOT_CONTENT_MESSAGE),
        ("√π", checking.ROOT_CONTENT_MESSAGE),
        ("π2", checking.EXACT_NUMBER_PLACEMENT_MESSAGE),
        ("√2 3", checking.EXACT_NUMBER_PLACEMENT_MESSAGE),
        ("1/2√3", checking.EXACT_AMBIGUOUS_DIVISION_MESSAGE),
        ("1/2π", checking.EXACT_AMBIGUOUS_DIVISION_MESSAGE),
        ("5/(√2-√2)", checking.DIVIDE_BY_ZERO_MESSAGE),
        ("5√(2", checking.BRACKET_MESSAGE),
        ("=5√2", checking.EQUALS_MESSAGE),
        (r"\frac{1}", checking.EXACT_MESSAGE),
        (r"\alpha", checking.EXACT_MESSAGE),
        (r"\pie", checking.EXACT_MESSAGE),
    ],
)
def test_unreadable_exact_answers_are_format_errors(answer, message):
    result = check_answer(exact(r"5\sqrt{2}"), answer)

    assert result == {"correct": False, "error": message}


def test_a_letter_equals_before_an_exact_answer_is_read():
    assert check_answer(exact(r"5\sqrt{2}"), "x=5√2") == {"correct": True, "error": None}


def test_nested_roots_of_perfect_squares_are_still_numbers():
    assert marked(exact("2"), "√(√16)")
    assert marked(exact(r"\sqrt{2}"), "√(√4*1)")


@pytest.mark.parametrize(
    "answer",
    [
        "√" * 20 + "2",
        "√(" * 9 + "2" + ")" * 9,
        "√10000000000000",
        "√99999999999999999999",
        "(√2+√3+√5+√7+√11+√13+√17+√19+√23+√29+√31)^20",
        "π^20*π^20*π^20",
        "(1+π)^20*(1+π)^20*(1+π)^20",
        "9" * 170 + "√2",
    ],
)
def test_huge_or_deeply_nested_exact_answers_are_refused_quickly(answer):
    started = time.perf_counter()
    result = check_answer(exact(r"5\sqrt{2}"), answer)
    elapsed = time.perf_counter() - started

    assert result["correct"] is False
    assert result["error"] in {
        checking.TOO_LARGE_MESSAGE,
        checking.NESTING_MESSAGE,
        checking.TOO_LONG_MESSAGE,
    }, result
    assert elapsed < 1


def test_large_prime_radicand_is_split_exactly():
    # 10^12 - 1 = 3^3 * 7 * 11 * 13 * 37 * 101 * 9901.
    assert marked(exact(r"\sqrt{999999000001}"), "√999999000001")
    assert marked(exact(r"3\sqrt{111111111111}"), "√999999999999")
    # 999983^2 is beyond trial division, but recognised as a square.
    assert marked(exact("999983"), "√999966000289")


def test_existing_modes_still_refuse_roots_and_pi():
    algebra = AlgebraicResponse(
        type="algebraic_expression",
        comparison_mode="symbolic_equivalence",
        canonical_expression="2x",
        canonical_latex="2x",
        variables=["x"],
        domain_constraints=[],
        accepted_equivalents=[],
        checker_config={},
    )

    assert check_answer(algebra, "2√x")["error"] == checking.EXPRESSION_MESSAGE
    assert check_answer(algebra, r"\sqrt{x}")["error"] == checking.EXPRESSION_MESSAGE


def test_authored_answer_that_is_unreadable_is_a_configuration_error():
    spec = exact("5√2", accepted=["5 root 2"])

    assert check_answer(spec, "7")["error"] == checking.CONFIGURATION_MESSAGE


def test_exact_surd_takes_no_variables_or_configuration():
    with pytest.raises(ValidationError, match="cannot declare variables"):
        exact(r"5\sqrt{2}", variables=["x"])
    with pytest.raises(ValidationError, match="empty checker_config"):
        exact(r"5\sqrt{2}", checker_config={"order": "ascending"})
