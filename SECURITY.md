# 安全策略 / Security Policy

> 我们重视仓库、自动化门禁与未来三维应用的安全，请通过私下渠道报告漏洞。
> We care about the security of this repository, its automated gates, and the future 3D application. Please report vulnerabilities privately.

## 支持的版本 / Supported Versions

**中文**

项目目前没有已发布版本。以下内容属于安全支持范围：`main` 分支上的仓库文件、`scripts/` 校验器、`.github/` 工作流与模板、CODEOWNERS，以及 GitHub 上的门禁配置。未来的可运行版本发布后，将在此明确受支持版本与安全更新窗口。

**English**

The project has no released versions yet. The following are in security scope: repository files on `main`, the `scripts/` validators, `.github/` workflows and templates, CODEOWNERS, and the gate configuration on GitHub. Once runnable releases exist, supported versions and a security-update window will be stated here.

## 报告漏洞 / Reporting a Vulnerability

**中文**

请使用 GitHub 仓库 **Security → Advisories → Report a vulnerability** 私下提交报告，或直接打开[私下漏洞报告](https://github.com/kuaizhongqiang/recreate-grand-view-garden/security/advisories/new)。不要为未修复漏洞创建公开 Issue、公开讨论或包含利用代码的 PR。

报告中请尽量包含：受影响的文件、工作流或提交；问题类型与影响；最小复现步骤；若已知，附上修复建议。可用中文或英文书写。不要在报告中发送令牌、密码、个人信息或与问题无关的敏感数据。

**English**

Submit reports privately through GitHub's **Security → Advisories → Report a vulnerability** flow in this repository, or open the [private vulnerability report](https://github.com/kuaizhongqiang/recreate-grand-view-garden/security/advisories/new) directly. Do not create public issues, public discussions, or PRs containing exploit code for an unfixed vulnerability.

Include as much as you can: affected files, workflow, or commit; issue type and impact; minimal reproduction steps; and a suggested fix if known. Write in Chinese or English. Do not send tokens, passwords, personal information, or sensitive data unrelated to the report.

## 处理范围 / Scope

**中文**

范围内示例：绕过必需检查或审核的配置缺陷；工作流权限过大或可被不可信输入利用；校验脚本的路径遍历、注入或拒绝服务问题；供应链与第三方 Action 风险；未来应用中的远程代码执行、跨站脚本、敏感数据泄露或未授权素材获取。一般性文案建议、非安全性的功能缺陷与社交工程不属于漏洞报告范围，应按普通 Issue 处理。

**English**

In-scope examples include configuration flaws that bypass required checks or reviews; excessive workflow permissions or workflows exploitable through untrusted input; path traversal, injection, or denial-of-service issues in validators; supply-chain and third-party action risks; and remote code execution, cross-site scripting, sensitive-data exposure, or unauthorized asset access in the future application. General wording suggestions, non-security feature bugs, and social engineering are not vulnerability reports and belong in ordinary issues.

## 披露与响应 / Disclosure and Response

**中文**

维护者会尽快在私下安全报告中确认收到、评估影响并协调修复。本项目不承诺固定响应时限，也不支付漏洞赏金。修复应尽量先在私下渠道验证；在修复可用前，请给维护者合理的协调披露时间，不要公开利用细节。披露内容、致谢方式与是否需要安全公告由维护者与报告者协商确定。

**English**

Maintainers will acknowledge receipt, assess impact, and coordinate remediation privately as soon as practical. This project does not promise fixed response times or pay bug bounties. When possible, verify the fix through the private channel first. Allow reasonable coordinated-disclosure time before the fix is available, and do not publish exploit details early. The maintainer and reporter will agree on disclosure content, credit, and whether an advisory is needed.

## 安全实践 / Security Practices

**中文**

- 工作流中的外部 Action 固定到完整 40 位提交 SHA，并限制为 GitHub 官方允许的 Action；由 Dependabot 定期提出更新 PR。
- 工作流显式声明最小权限，默认仅需 `contents: read`，不向 PR 暴露仓库密钥。
- 分支与标签保护由 GitHub 规则集执行；任何权限或工作流修改都需要代码所有者审核。
- 不在仓库中保存密钥；怀疑泄露时立即私下报告，并由管理员撤销与轮换凭证。

**English**

- External actions in workflows are pinned to full 40-character commit SHAs and limited to allowed official GitHub actions; Dependabot proposes update PRs regularly.
- Workflows declare minimal permissions explicitly, needing only `contents: read` by default, and expose no repository secrets to pull requests.
- GitHub rulesets enforce branch and tag protection; any permission or workflow change requires code owner review.
- No secrets belong in the repository. If a leak is suspected, report it privately immediately and let the administrator revoke and rotate the credential.
