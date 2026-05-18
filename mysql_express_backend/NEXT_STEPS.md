# Next steps on this PC

The backend files are ready, but this computer currently does not have MySQL installed.

After installing MySQL Server:

1. Open `.env` and set your real MySQL password if needed.
2. Open PowerShell in this folder.
3. Run:

```powershell
.\setup_after_mysql_install.ps1
```

If PowerShell blocks scripts on your PC, run the commands manually:

```powershell
& "C:\Program Files\nodejs\npm.cmd" install
mysql -u root -p < ".\sql\001_schema.sql"
mysql -u root -p flood_monitoring < ".\sql\002_seed.sql"
& "C:\Program Files\nodejs\npm.cmd" run dev
```

Then test:

```text
http://127.0.0.1:3000/api/devices
```
