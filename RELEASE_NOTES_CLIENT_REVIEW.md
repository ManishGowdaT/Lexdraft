# LexDraft — Release Notes

## Updates after our review call

This release adds workflow improvements for Partners, Lawyers, and Clients. The existing document-generation, review, approval, and vault workflows remain available.

### 1. Manual DOCX Selection

Partners can upload a DOCX document and manually select the dynamic fields that should be reused in document generation. The saved template can then be managed in Template Studio and used from Document Generator.

![Manual template and Template Studio](audit_screenshots_v3/008_template_studio.png)

### 2. Lawyer permission controls

Partners can enable or disable lawyer permissions using dedicated toggle controls, including:

- Allowing a lawyer to invite clients
- Allowing a lawyer to download agreements

This gives the Partner clearer control over document access and client-invitation actions.

![Settings and permission controls](audit_screenshots_v3/014_settings.png)

### 3. Password-protected Client document review

Documents sent to Clients for review are now protected by a security password/PIN before the agreement is displayed. The Client must verify successfully before viewing or taking an approval action.

![Document review and vault workflow](audit_screenshots_v3/007_doc_vault.png)

### 4. Lawyer invitation limit

Partners can define the maximum number of Lawyers allowed in the workspace. Additional lawyer invitations are restricted once the configured limit is reached.

![Workspace settings](audit_screenshots_v3/014_settings.png)

### 5. Rejection reason and comments

Clients can provide a required reason when rejecting a document. The reason is retained with the review record and is visible to the Partner through the Workflow Kanban, allowing the team to understand what needs to be corrected.

![Workflow Kanban](audit_screenshots_v3/009_kanban.png)

## Features planned for a future release

### DigiLocker / Aadhaar integration

DigiLocker and Aadhaar verification have not been enabled in this release because they require separate production credentials, government/API onboarding, consent handling, identity-data security controls, and compliance validation. Implementing this safely requires a dedicated integration and approval process rather than a UI-only change.

### WhatsApp and regular SMS notifications

WhatsApp and SMS notifications are also planned for a future release. They require provider accounts, approved message templates, sender configuration, delivery-status handling, retry logic, and production billing/configuration. Email notifications remain the current supported communication channel.

## Where to check the updates

- Template Studio — review and manage Manual DOCX templates
- Document Generator — use saved templates
- Settings & Team — manage lawyer permissions and workspace limits
- Client Review — verify the security password before document access
- Workflow Kanban — monitor approvals, rejections, and rejection reasons

![Document Generator](audit_screenshots_v3/006_doc_gen.png)

![Lawyer Workbench](audit_screenshots_v3/005_lawyer_workbench.png)

