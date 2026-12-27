# Changes to the test cases

## Set 1: changes from fixture pack v1

The pack was frozen on Dec 25, 2026, before any code. All data is fictional. These are the only differences from it.

### One expected answer changed

| Case | Pack v1 | Now | Why |
|---|---|---|---|
| M8, a quote in all lower case | QUOTE VERIFIED | NOT VERIFIED | The project spec allows NFC and an explicit character table, and letter case is in neither. |

### Three inputs fixed, same expected answer

| Case | Problem in the pack | Fix |
|---|---|---|
| M1 | "reduced road salt use by 8 percent" isn't a substring of the 18 percent sentence, so the case didn't test the substring trap. | The quote is now "8 percent compared with last winter.", which is one. |
| M4 | The first half wasn't a real sentence, so it failed for the wrong reason. | It now joins two real sentences. |
| M7 | The quote is wrapped in quotation marks that the source doesn't have, and the pack's rules had no way to remove them. | One matching outer pair counts as a wrapper. |

A test confirms that a naive checker accepts M1, M3, M4 and M8.

### Cases added

- **M11:** invisible zero-width and soft-hyphen characters.
- **M12:** periods inside "approx." and "12.5".
- **I4:** the whole section is gone.
- **I5:** the section is withdrawn, but its sentence is quoted elsewhere.

### Text added

The cosmetic version rewords an introduction, so all three versions now have one. The character table also covers dashes and ellipses.

## Set 2 and the known limits

We wrote these on Dec 27, 2026, after the engine was finished, and committed their expected answers in `b1d8fc0` before running any of them. The engine did not change.

| | Cases | First run |
|---|---|---|
| Set 2 | 18 | 18 as expected |
| Known limits | 7 | 7 missed, as predicted |

No expected answer and no input has changed since that commit.
