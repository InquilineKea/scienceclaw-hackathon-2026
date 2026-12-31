# Deduplicated remaining ScienceClaw HPC archive recovery

Three additional run packages contain 1,895 exact source records, including mechanical/recoil fields, graph and rank diagnostics, decorin/GAG molecular systems and commissioning, and December model fields/interventions/replays. Read [catalog](catalog.json) and [coverage audit](coverage-audit.json). The ZIP includes a SHA-256 member manifest. No new simulations were run. Existing identical records were not copied again. Mixed agent/source and third-party workbook were held for separate review, as were operational metadata and paths with privacy markers. These scoped records do not prove complete preservation of the entire laptop or cloud fleet.

Reconstruct all three archives with `python3 recovered-data/hpc-batch-20261231-03/restore.py /tmp/hpc-recovered-03` or use the release downloads.
