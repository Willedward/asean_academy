begin;

-- Mocks C and D reuse the protected diagnostic session tables, one purpose per mock.
-- New enum values are usable only after this transaction commits, so the composition
-- check that names them is widened by the next migration.
alter type english_diagnostic_purpose add value 'mock_c';
alter type english_diagnostic_purpose add value 'mock_d';

commit;
