from learning_api.content_review import batch_review_progress


def _item(batch, state):
    return {"batch_id": batch, "review_state": state}


def test_batches_are_grouped_into_none_partial_and_complete():
    items = [
        _item("a", "unreviewed"),
        _item("a", "unreviewed"),
        _item("b", "approved"),
        _item("b", "unreviewed"),
        _item("c", "approved"),
        _item("c", "published"),
        _item("c", "publication_requested"),
        _item("d", "changes_requested"),
        _item("d", "unreviewed"),
        _item("e", "partially_approved"),
        _item(None, "approved"),
    ]
    progress = batch_review_progress(items)
    assert progress["a"] == {"total": 2, "accepted": 0, "reviewed": 0, "progress": "none"}
    assert progress["b"]["progress"] == "partial"
    assert progress["c"] == {"total": 3, "accepted": 3, "reviewed": 3, "progress": "complete"}
    assert progress["d"]["progress"] == "partial"
    assert progress["e"]["progress"] == "partial"
    assert None not in progress
