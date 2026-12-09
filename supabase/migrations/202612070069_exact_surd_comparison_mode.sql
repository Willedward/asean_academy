begin;

-- Calculator-free maths answers given exactly, with square roots and pi
-- (5\sqrt{2}, \frac{\sqrt{3}}{2}, 12\pi), use the deterministic exact_surd checker
-- already supported by the authored JSON contract and application domain.
alter type math_comparison_mode add value if not exists 'exact_surd';

commit;
