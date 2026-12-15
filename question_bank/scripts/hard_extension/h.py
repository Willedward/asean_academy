"""Shared shortcuts for the topic modules."""
from fractions import Fraction as F  # noqa: F401
import math  # noqa: F401

from lib import alg, expr, frac, num, part, ratio, surd  # noqa: F401
from pipeline import spec  # noqa: F401

CHART = "nextscholar-data-chart-svg-v1"


def single(prompt, marks, outcome, response, hints, solution, wrong):
    """A one-part question: the whole task sits in the part prompt and the stem is empty."""
    return [part(None, prompt, marks, outcome, response, hints, solution, wrong)]


def lst(values, latex=None):
    """Two or more numbers in ascending order, such as the roots of a quadratic."""
    text = "[" + ",".join(str(v) for v in values) + "]"
    return alg("ordered_numeric_list", text, latex or r",\;".join(str(v) for v in values),
               config={"order": "ascending", "allow_equivalent_fractions": True})


def pf(number, latex):
    """A prime factorisation answer, for example pf(360, r"2^3 \\times 3^2 \\times 5")."""
    return alg("prime_factorisation", str(number), latex,
               config={"require_prime_bases": True, "allow_factor_reordering": True})
