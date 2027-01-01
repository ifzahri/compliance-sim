# Framework labels

Control numbers with short topic labels **written for this project**. They are not the official
titles: CIS Benchmarks and ISO standards are copyrighted, so get the real wording from
[CIS](https://www.cisecurity.org/benchmark/azure) or [ISO](https://www.iso.org/standard/27001).

NIST SP 800-53 is in the public domain. Its official titles are read from NIST's own catalogue.

`npm run sync:azure` joins these files with Microsoft's initiatives into `data/azure/frameworks.json`.
It stops if Microsoft adds a CIS or ISO control that has no label here.
