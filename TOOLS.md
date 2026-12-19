# Choose a tool by function

Select a tool in the workspace, then choose **Open just this tool**. Bookmark the new tab. A link such as `/?task=finance.vat` opens only the VAT calculator after authorisation. A link grants no access. The original installation still serves its other authorised tools.

## Download a standalone deployment

1. Open the successful GitHub Actions Local pilot run for the revision you trust. Under Artifacts download **windows-tools** while retained. Sign in to GitHub if prompted.
2. Extract the outer archive and open INDEX.md. Choose one ZIP by its function. Each is a separate source distribution. No suite installation is required.
3. Extract that ZIP into an empty folder. Read README.md first. Use Node 24, Windows, .NET 10, IIS Windows Authentication and mapped groups. Local AI tools also need the configured guard and model.
4. Set MI_TASKS to the single ID shown in the archive. Never mix folders, existing data stores, secrets or browser builds across deployments. Test only with fictional data. Check an allowed account and a denied account, then confirm a different task cannot run.

For example, use `calculate-vat-and-flag-duplicate-invoices-windows.zip` and `MI_TASKS=finance.vat`. Finance identifies the access group. Keep existing IDs for links, permissions and integrations. Shared calculation and safety code is included. The generated catalogue contains only one entry.

## Rebuild from a clean checkout

After `npm ci --ignore-scripts`, run from the repository root with an empty tool-packages output directory.

```sh
npm run package:tools -- finance.vat
```

Use `npm run package:tools` for all tools. Move an earlier output directory aside before rebuilding. The builder refuses to mix versions. Each archive is extracted and checked separately. The output appears only after every selected tool passes. Review the explicit file list when adding runtime modules. Never distribute local configuration or credentials. These packages require deployment and validation by an administrator. They are not signed installers.

## Maintenance

| Change | File |
| --- | --- |
| Names, labels and examples | `catalog.mjs` and `infrastructure-catalog.mjs` |
| Edition-specific files, setup and access checks | `package-tools.mjs` |
| Archive creation, verification and cleanup | `packaging/build.mjs` |

Both editions use the same build logic in separate checkouts. Keep changes to that module and its tests in sync. Each checkout builds independently.
