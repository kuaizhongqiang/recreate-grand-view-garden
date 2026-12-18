# Security Policy

English | [中文](SECURITY.zh.md)

We care about the security of this repository, its automated gates, and the future 3D application. Please report vulnerabilities privately.

## Supported Versions

The project has no released versions yet. The following are in security scope: repository files on `main`, the `scripts/` validators, `.github/` workflows and templates, CODEOWNERS, and the gate configuration on GitHub. Once runnable releases exist, supported versions and a security-update window will be stated here.

## Reporting a Vulnerability

Submit reports privately through GitHub's **Security → Advisories → Report a vulnerability** flow in this repository, or open the [private vulnerability report](https://github.com/kuaizhongqiang/recreate-grand-view-garden/security/advisories/new) directly. Do not create public issues, public discussions, or PRs containing exploit code for an unfixed vulnerability.

Include as much as you can: affected files, workflow, or commit; issue type and impact; minimal reproduction steps; and a suggested fix if known. Write in Chinese or English. Do not send tokens, passwords, personal information, or sensitive data unrelated to the report.

## Scope

In-scope examples include configuration flaws that bypass required checks or reviews; excessive workflow permissions or workflows exploitable through untrusted input; path traversal, injection, or denial-of-service issues in validators; supply-chain and third-party action risks; and remote code execution, cross-site scripting, sensitive-data exposure, or unauthorized asset access in the future application. General wording suggestions, non-security feature bugs, and social engineering are not vulnerability reports and belong in ordinary issues.

## Disclosure and Response

Maintainers will acknowledge receipt, assess impact, and coordinate remediation privately as soon as practical. This project does not promise fixed response times or pay bug bounties. When possible, verify the fix through the private channel first. Allow reasonable coordinated-disclosure time before the fix is available, and do not publish exploit details early. The maintainer and reporter will agree on disclosure content, credit, and whether an advisory is needed.

## Security Practices

- External actions in workflows are pinned to full 40-character commit SHAs and limited to allowed official GitHub actions; Dependabot proposes update PRs regularly.
- Workflows declare minimal permissions explicitly, needing only `contents: read` by default, and expose no repository secrets to pull requests.
- GitHub rulesets enforce branch and tag protection; any permission or workflow change requires code owner review.
- No secrets belong in the repository. If a leak is suspected, report it privately immediately and let the administrator revoke and rotate the credential.
