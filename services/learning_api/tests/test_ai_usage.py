from datetime import date

from learning_api.ai_usage import periods


def test_periods_cover_the_range_with_monday_weeks_and_calendar_months():
    assert periods(date(2026, 12, 30), date(2027, 1, 2), "day") == [
        date(2026, 12, 30), date(2026, 12, 31), date(2027, 1, 1), date(2027, 1, 2)]
    assert periods(date(2026, 12, 2), date(2026, 12, 14), "week") == [
        date(2026, 11, 30), date(2026, 12, 7), date(2026, 12, 14)]
    assert periods(date(2026, 11, 15), date(2027, 2, 1), "month") == [
        date(2026, 11, 1), date(2026, 12, 1), date(2027, 1, 1), date(2027, 2, 1)]
