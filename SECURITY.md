# Security policy

## Supported versions

Security fixes are made for the latest release on the default branch.

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's private vulnerability reporting: open the repository's **Security** tab and choose **Report a vulnerability**. Include the kit version, the steps to reproduce with synthetic data, and the impact you expect.

You can expect an acknowledgement within a week. Once a fix is released, the report can be disclosed.

## Scope

The kit runs locally and relies on your storage permissions, such as SharePoint, for access control. Reports are especially welcome on:

- writing outside the owner's zone, or reading outside the team folder;
- running code or following instructions from a teammate's files, Git configuration or records;
- request or record files that bypass validation;
- leaking personal data beyond what the documentation describes.

Misconfigured SharePoint permissions are outside the kit's scope; see the [pilot guide](docs/pilot.md) for verification steps.
