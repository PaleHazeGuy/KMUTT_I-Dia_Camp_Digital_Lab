# Installer

Not started. Rules for the install and uninstall scripts:

- Install records everything it adds or changes, with the old values. Uninstall reverses that record and nothing else.
- If the CH340 driver was already on the PC, leave it there.
- The remote trigger is tied to a camp ID, so an old value can't remove next year's install.
- The sheet can only say whether to uninstall. It never carries commands.
- Each install has an expiry date in case the PC never gets back online.
- The uninstaller also runs on its own from a USB stick.
- Turn off dev tools with the browser policy `DeveloperToolsAvailability` = 2 (Chrome and Edge), because the page can only block their shortcuts. Uninstall puts the old value back.
- When it finishes, it reports what was removed and what was left.
