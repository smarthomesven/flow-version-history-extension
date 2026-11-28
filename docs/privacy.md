# Privacy Policy – Flow Version History for Homey

**Last updated:** November 28, 2026

## 1. Introduction

Flow Version History for Homey ("the Extension") is a browser extension that allows users to view the version history of their Homey Flows and restore previous revisions directly from the Homey Web App (https://my.homey.app).

Your privacy is important to us. This Privacy Policy explains what information the Extension accesses, how that information is used, and how it is handled.

The Extension is designed to operate locally within your browser and communicate directly with your Homey device using your existing authenticated Homey session.

## 2. Information We Access

To provide its functionality, the Extension accesses the following information:

### 2.1 Homey Authentication Information

The Extension reads the existing Homey API session information stored in the local storage of the Homey Web App.

This includes:
- Your Homey ID.
- Your Homey API authentication token.

The authentication token is used exclusively to make authenticated API requests to your Homey device and retrieve or restore flow revisions.

The Extension does not independently collect, store, transmit, or share your authentication credentials with the Extension developer or any third party.

### 2.2 Homey Flow Information

When you open the version history of a Flow, the Extension accesses information required to identify and manage that Flow, including:
- Flow IDs.
- Flow names.
- Flow types (standard or advanced).
- Saved revision metadata, such as revision names and timestamps.
- Flow contents associated with previously saved revisions, when restoring a revision.

This information is retrieved directly from your Homey device and its installed Flow Version History app.

### 2.3 Website Content

The Extension runs on the Homey Web App and accesses specific parts of its page content and application state.

This includes inspecting the Homey Web App's React component information to identify the Flow associated with a context menu and determining the current Flow when displaying the version history interface.

This access is necessary for integrating the Extension into the existing Homey user interface.

## 3. How We Use Information

The information accessed by the Extension is used exclusively to provide its core functionality:

- Identify the Flow for which version history is requested.
- Retrieve saved revisions from the Flow Version History app installed on your Homey.
- Display revision names and timestamps.
- Retrieve previously saved Flow data when a revision is restored.
- Restore a selected revision to the corresponding Flow through the Homey API.
- Determine whether the connected Homey is supported.

The Extension does not use this information for advertising, analytics, profiling, or any unrelated purpose.

## 4. Data Storage and Sharing

**The Extension developer does not collect or operate a server that receives your personal data.**

The Extension:
- Does not send personal information to the Extension developer.
- Does not use external analytics or tracking services.
- Does not contain advertising or tracking technologies.
- Does not maintain its own database of user information.
- Does not transmit Homey authentication tokens to third parties.

All API communication takes place directly between your browser and your Homey device or the Homey infrastructure used by your account.

Saved Flow revisions are managed by the Flow Version History app installed on your Homey. The Extension itself does not independently store revision data.

## 5. Third-Party Services

The Extension interacts with the following services:

**Homey Web App and Homey API**

The Extension communicates with Homey services to retrieve Flow information, access saved revisions, and restore previous versions.

These requests are authenticated using your existing Homey session.

Homey services are operated by Athom B.V. Their own privacy policy and terms apply to their services.

Homey Privacy Policy: https://homey.app/privacy/

**Flow Version History Homey App**

The Extension retrieves revision metadata and saved Flow files from the Flow Version History app installed on your Homey.

The handling and storage of revision data are subject to the functionality and configuration of that Homey app.

## 6. Permissions and Website Access

The Extension is configured to run exclusively on:

https://my.homey.app/*

It requires access to website content and authentication information to integrate with the Homey Web App and communicate with the Homey API using your existing session.

The Extension does not request access to unrelated websites or browser data.

## 7. Data Retention and Deletion

The Extension does not independently retain personal information or maintain a remote database.

Authentication information remains managed by the Homey Web App. Flow revision data remains managed by the Flow Version History app on your Homey.

You can remove the Extension at any time through your browser's extension management interface.

To remove saved Flow revisions, use the relevant functionality of the Flow Version History Homey app, where available.

## 8. Security

The Extension takes reasonable measures to limit access to the information required for its functionality.

In particular:
- API requests use HTTPS.
- Authentication tokens are read from the existing Homey session and are not intentionally exposed to external services.
- Requests to restore a revision require explicit user confirmation.
- Revision files retrieved from external URLs are restricted to the corresponding Homey connection origin.
- The Extension does not send authentication tokens to arbitrary external domains.

Users should keep their browser and Homey account secure and avoid sharing their authenticated sessions.

## 9. Children's Privacy

The Extension is not specifically directed at children and does not knowingly collect personal information from children.

## 10. Changes to This Privacy Policy

This Privacy Policy may be updated from time to time to reflect changes in the Extension's functionality or applicable legal requirements.

Any updates will be published at the location where this Privacy Policy is hosted. The date at the top of this document indicates when it was last updated.

## 11. Contact

If you have questions, concerns, or requests regarding this Privacy Policy or the Extension's handling of information, please contact the Extension developer through the support or contact information provided on the Extension's distribution page.
