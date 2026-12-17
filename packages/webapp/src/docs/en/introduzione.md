# Introduction

Graph Italia was created for internal use by the Department for Digital Transformation. On this service, staff of public administrations can try a version with limited features, to experiment with it and then adopt the [open source version](https://github.com/italia/graph-italia) in their own administration.

Graph Italia is the platform that turns your data into charts, maps, numeric indicators (KPIs) and dashboards. It is designed to make public administration data easier to visualise and works with any tabular dataset.

## Signing in

<!-- password:off -->
On this instance you sign in **only with SPID or CIE**: there are no email and password accounts. On your first sign-in we ask for the email of your administration, to confirm with a code (the personal email of your SPID identity is not used), and for the public administration you work for.
<!-- /password -->
<!-- password:on -->
You can create an account with email and password, confirmed by a verification code, or sign in with SPID or CIE if the instance supports it.
<!-- /password -->

## How it is organised

- **Personal projects**: this is where you find the list of everything you have created. Every account already has a personal project; you can create more and share them with other people through the [Organizations](/docs/organizzazioni) feature.
- **Items**: items are the materials you have created: charts, KPI groups, maps, dashboards and data sources. They are listed in your Private Area.
<!-- publishing:on -->
- **Visibility**: each item can be set to **public** (visible to anyone with the link and embeddable in other sites) or **private** (visible only inside your Private Area). You can change the visibility of your items in the **Setup Info** section of the editor.
<!-- /publishing -->
<!-- publishing:off -->
- **Visibility**: every item created on Graph Italia is set to private visibility (visible only to whoever created it, inside the Private Area). It can be shared only within your own organization, by creating a shared workspace by invitation (visible inside the Organizations area).
- **Integration**: on this instance items have no public link and cannot be embedded with an iframe. To show them in your website or application you use the component library or the API client with a project **API key** (see [Sharing and integrating](/docs/condivisione)).
<!-- /publishing -->

## First steps

1. From your **Private Area**, click **Create new** and choose the type of item you want to create.
2. Load the data from a local file (CSV, JSON) or from an external URL. Check that the data was imported correctly, or fix it.
3. Configure the look of the item using the live preview.
<!-- publishing:on -->
4. Save, publish and share the link or the embed code.
<!-- /publishing -->
<!-- publishing:off -->
4. Save, generate a project API key and integrate the item in your website with the component library.
<!-- /publishing -->

Read the [Getting started](/quickstart) guide for practical tips on using the platform. The chapters of this documentation, instead, go deeper into each part.
