# Security policy

NexPulse watches other people's APIs and stores the credentials needed to reach them, so security
reports are taken seriously.

## Supported versions

Only the latest release and the `main` branch receive security fixes.

## Reporting a vulnerability

**Please do not open a public issue, pull request or discussion for a security problem.**

Report it privately through GitHub Security Advisories:

1. Open the [Security tab](https://github.com/DarkWizardCK-24/NexPulse/security) of this repository.
2. Click **Report a vulnerability**
   (or go straight to [the private report form](https://github.com/DarkWizardCK-24/NexPulse/security/advisories/new)).
3. Describe the issue, the affected version or commit, steps to reproduce, and the impact you expect.

Only the maintainer can see the report. You can expect:

- an acknowledgement within 7 days,
- an assessment and, if confirmed, a fix plan within 30 days,
- credit in the published advisory, unless you prefer to stay anonymous.

Please give a reasonable time to release a fix before disclosing details publicly.

## Scope

The NexPulse web app in this repository: sign-in and session handling, the `/api` proxy, and anything
that could expose data across workspaces in the browser. Issues in the API belong in
[DarkWizardCK-24/NexPulse-Backend](https://github.com/DarkWizardCK-24/NexPulse-Backend/security).

Out of scope: findings that need a compromised machine or account, denial of service by sheer volume,
and reports produced only by automated scanners without a demonstrated impact.
