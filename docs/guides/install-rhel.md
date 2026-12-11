---
title: Install on RHEL
nav_order: 6
---

# Install on RHEL

These instructions install the widgets into an existing Zabbix frontend on
Red Hat Enterprise Linux 9 or later, using either Apache HTTP Server or Nginx.
They assume the frontend was installed from the official Zabbix packages. The
widgets were tested with Zabbix 7.4.16 and 8.0.0; the RHEL and web-server
combinations below have not been tested separately.

Run the commands on the machine hosting the **frontend**, which may be
different from the Zabbix server. You need shell access with `sudo`, an
administrator account allowed to manage modules, and `unzip`.
If needed, install the extraction tool with `sudo dnf install unzip`.

## Find the frontend

The official package location is `/usr/share/zabbix/ui`, so the module
directory is `/usr/share/zabbix/ui/modules`. Check that it is the frontend
actually served by your web server:

```sh
ls -ld /usr/share/zabbix/ui /usr/share/zabbix/ui/modules
ls -l /usr/share/zabbix/ui/index.php
```

- **Apache HTTP Server:** check the Zabbix configuration under
  `/etc/httpd/conf.d/` and any included configuration. Look for an `Alias`
  or `DocumentRoot` pointing to the frontend. The usual URL is
  `https://your-host/zabbix`.
- **Nginx:** check the enabled configuration under `/etc/nginx/`; look for
  the frontend `root` or `alias`. The usual URL is `https://your-host/`.

Your URL, TLS configuration and paths may differ. If the frontend lives
elsewhere, substitute its `modules` directory in the commands below. These
instructions do not configure or install the web server or Zabbix.

## Install the package

Download the **release ZIP**, not GitHub's generated source archive, from
the [project releases](https://github.com/stegenfeldt/zabbix-status-grid-widgets/releases).
Transfer it to the frontend machine and verify it against any checksums
supplied with the release. Then choose either the manual or scripted steps
below for a new installation.

### Manual installation

These commands use the default frontend path and an example release ZIP in
`~/Downloads`. Replace the archive and frontend paths if yours differ. Run
each step in order and stop if a command fails.

1. Inspect the archive and extract it to a new staging directory:

   ```sh
   unzip -l "$HOME/Downloads/zabbix-status-grid-1.0.0.zip"
   mkdir "$HOME/zabbix-widget-install" &&
     unzip -q "$HOME/Downloads/zabbix-status-grid-1.0.0.zip" -d "$HOME/zabbix-widget-install"
   ```

   If the staging directory already exists, choose another empty, new
   directory and substitute its path below. Do not extract over old files.
2. Confirm the desired module directories contain `manifest.json` and the
   frontend's module directory exists:

   ```sh
   ls -l "$HOME/zabbix-widget-install/zabbix_host_status_grid/manifest.json"
   ls -l "$HOME/zabbix-widget-install/zabbix_trigger_status_grid/manifest.json"
   ls -l "$HOME/zabbix-widget-install/zabbix_item_status_grid/manifest.json"
   ls -ld /usr/share/zabbix/ui/modules
   ```

3. Install only the modules you need. Each `mkdir` fails if the destination
   already exists; do not overwrite an existing module. For an existing
   installation, use the upgrade guidance instead.

   **Host:**

   ```sh
   sudo mkdir /usr/share/zabbix/ui/modules/zabbix_host_status_grid &&
     sudo cp -R "$HOME/zabbix-widget-install/zabbix_host_status_grid/." /usr/share/zabbix/ui/modules/zabbix_host_status_grid/ &&
     sudo chmod -R u=rwX,go=rX /usr/share/zabbix/ui/modules/zabbix_host_status_grid
   ```

   **Trigger:**

   ```sh
   sudo mkdir /usr/share/zabbix/ui/modules/zabbix_trigger_status_grid &&
     sudo cp -R "$HOME/zabbix-widget-install/zabbix_trigger_status_grid/." /usr/share/zabbix/ui/modules/zabbix_trigger_status_grid/ &&
     sudo chmod -R u=rwX,go=rX /usr/share/zabbix/ui/modules/zabbix_trigger_status_grid
   ```

   **Item:**

   ```sh
   sudo mkdir /usr/share/zabbix/ui/modules/zabbix_item_status_grid &&
     sudo cp -R "$HOME/zabbix-widget-install/zabbix_item_status_grid/." /usr/share/zabbix/ui/modules/zabbix_item_status_grid/ &&
     sudo chmod -R u=rwX,go=rX /usr/share/zabbix/ui/modules/zabbix_item_status_grid
   ```

   If copying or setting permissions fails after `mkdir`, the destination may
   be incomplete. Resolve that before retrying; do not copy over it.
4. Confirm each installed module contains a manifest directly inside its
   directory, for example:

   ```sh
   ls -l /usr/share/zabbix/ui/modules/zabbix_host_status_grid/manifest.json
   ```

   Keep module files owned by an administrator, not writable by the web-server
   or PHP user. Both processes need read access to files and search access to
   directories. Remove the staging directory when finished, then continue
   to [SELinux](#selinux) and [enable and verify](#enable-and-verify).

### Scripted installation

1. Set `ARCHIVE` to its actual path and inspect its contents:

   ```sh
   ARCHIVE="$HOME/Downloads/zabbix-status-grid-1.0.0.zip"
   unzip -l "$ARCHIVE"
   ```

2. Extract into a temporary directory. Do not extract directly over an
   existing installation:

   ```sh
   STAGING=$(mktemp -d)
   unzip -q "$ARCHIVE" -d "$STAGING"
   ls "$STAGING"
   ```

3. For a **new installation**, copy each module. This stops at the first
   missing manifest or existing destination; it does not overwrite existing
   files or continue with later modules. The package contains independent
   modules, so omit any you do not need.

   ```sh
   MODULES=/usr/share/zabbix/ui/modules
   if [ ! -d "$MODULES" ]; then
     echo "Module directory not found: $MODULES" >&2
   else
     for module in zabbix_host_status_grid zabbix_trigger_status_grid zabbix_item_status_grid; do
       if [ ! -f "$STAGING/$module/manifest.json" ]; then
         echo "Missing manifest: $STAGING/$module" >&2
         break
       elif [ -e "$MODULES/$module" ] || [ -L "$MODULES/$module" ]; then
         echo "Already exists; do not overwrite: $MODULES/$module" >&2
         break
       fi
       sudo cp -R "$STAGING/$module" "$MODULES/" &&
         sudo chmod -R u=rwX,go=rX "$MODULES/$module" || break
     done
   fi
   ```

   Confirm that each desired module has a manifest directly inside its
   directory, for example:

   ```sh
   ls -l "$MODULES/zabbix_host_status_grid/manifest.json"
   ```

   Keep module files owned by an administrator, not writable by the web-server
   or PHP user. Both processes need read access to files and search access to
   directories. Remove the temporary staging directory when finished.

## SELinux

If SELinux is enabled, restore the policy-defined labels on each installed
module directory before enabling it. For example:

```sh
sudo restorecon -Rv /usr/share/zabbix/ui/modules/zabbix_host_status_grid
sudo restorecon -Rv /usr/share/zabbix/ui/modules/zabbix_trigger_status_grid
sudo restorecon -Rv /usr/share/zabbix/ui/modules/zabbix_item_status_grid
```

Omit commands for modules you did not install. For a customized frontend
path, use that path instead and confirm its file-context policy is appropriate.
Check labels with `ls -Zd` and investigate SELinux audit denials if access
still fails. Do not disable SELinux or grant writable web-content access as a
workaround. The
[Zabbix package installation guide](https://www.zabbix.com/documentation/7.4/en/manual/installation/install_from_packages)
describes the optional Zabbix SELinux policy package.

## Enable and verify

1. Sign in to Zabbix and open **Administration → General → Modules**.
2. Select **Scan directory**, then enable each installed status grid.
3. Edit a dashboard, add a status grid and save it. See the
   [Host](host-status-grid.md), [Trigger](trigger-status-grid.md) and
   [Item](item-status-grid.md) guides.

A web-server restart is normally unnecessary for new module files. If the
widget or its assets do not appear, refresh the browser, verify the frontend
path, permissions and SELinux labels, and check `/var/log/httpd/error_log` for
Apache or `/var/log/nginx/error.log` for Nginx, plus the PHP error log
configured for your installation.

## Upgrade

Back up existing module directories and schedule an appropriate maintenance
window. Disable the affected modules in Zabbix, replace each entire module
directory with the corresponding directory from the new release, and retain
the same directory names. Do not merge new files over old files: obsolete files
may remain. Restore readable permissions and SELinux labels, scan the
directory, and enable the modules again. Verify dashboards and refresh the
browser. Existing dashboard configurations should be retained; the release
notes identify exceptions.

For the old `zabbix_status_grid` directory, follow the
[migration note](../index.md#install) before enabling the Host grid.

See Zabbix's [frontend module installation](https://www.zabbix.com/documentation/7.4/en/manual/extensions/frontendmodules)
and [frontend installation](https://www.zabbix.com/documentation/7.4/en/manual/installation/frontend)
documentation.
