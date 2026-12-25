# Security policy

## Report a problem

Please don't open a public issue for a security problem. [Report it privately on GitHub](https://github.com/rahulkr-dev/keyxray/security/advisories/new) instead.

Include the steps to reproduce it, and what someone could do with it. You'll get a reply on the report, and credit in the fix if you want it.

## What is covered

The latest version on `main` and the live site, <https://keyxray.pages.dev/>. Older versions don't get fixes.

The most sensitive part is `POST /api/page`, which fetches public web pages for text import. A way past its checks on private addresses, redirects, ports, page size or time is worth reporting.

Please test against a copy running on your own machine, not the live site.
