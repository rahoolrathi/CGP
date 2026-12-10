# Client release (Android APK)

Steps for the final client build and a clean start on the live system. Run each command on its
own, in PowerShell, from the folder named. Nothing here contains a secret: passwords are typed
into prompts or into files outside the repo.

## 1. Server up to date

1. GitHub → Actions → **Backend image** → Run workflow (branch `main`).
2. Railway → API service → **Redeploy** once the image is built.
3. No database migration is needed for this release.

## 2. Release key (once; keep it forever)

Every future update must be signed with this same key, so back it up somewhere safe.

```powershell
keytool -genkeypair -v -storetype PKCS12 -keystore D:\secrets\cgb-release.jks -alias cgb-steps -keyalg RSA -keysize 2048 -validity 10000
```

Then add four lines to `%USERPROFILE%\.gradle\gradle.properties` (create the file if needed):

```powershell
notepad "$env:USERPROFILE\.gradle\gradle.properties"
```

```
CGB_UPLOAD_STORE_FILE=D:/secrets/cgb-release.jks
CGB_UPLOAD_KEY_ALIAS=cgb-steps
CGB_UPLOAD_STORE_PASSWORD=<the password you chose>
CGB_UPLOAD_KEY_PASSWORD=<the same password>
```

## 3. Build the APK

The app reads the live API address from the Cloudflare config file at launch, but only if the
build itself is not pointed at localhost, so set the production values for this window first.

```powershell
cd D:\APPS\CGP\apps\mobile
```

```powershell
$env:NODE_ENV = "production"; $env:EXPO_PUBLIC_API_URL = "https://cgb-steps-api-production.up.railway.app"; $env:EXPO_PUBLIC_CONFIG_URL = "https://cgbsteps.cgbsteps.workers.dev/app-config.json"
```

```powershell
Remove-Item -Recurse -Force "$env:TEMP\metro-cache", "node_modules\.cache" -ErrorAction SilentlyContinue
```

```powershell
cd android; .\gradlew clean assembleRelease "-PreactNativeArchitectures=arm64-v8a,armeabi-v7a"
```

The APK is `apps\mobile\android\app\build\outputs\apk\release\app-release.apk`.
`arm64-v8a,armeabi-v7a` covers every Android phone from the last ten years; drop
`armeabi-v7a` for a faster build if all phones are recent.

Check it is signed with the release key (not the debug key):

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\build-tools\$((Get-ChildItem "$env:LOCALAPPDATA\Android\Sdk\build-tools" | Sort-Object Name | Select-Object -Last 1).Name)\apksigner.bat" verify --print-certs app\build\outputs\apk\release\app-release.apk
```

The certificate line must not say `Android Debug`.

Phones with an earlier test build must **uninstall it first**: the new key cannot update an app
signed with the debug key.

## 4. Clean start on the live system

Order matters: remove test people while an admin can still sign in, then wipe activity, then
name the new admin. Keep at least one admin account you can sign in with.

1. Admin site → Employees → delete each test employee (needs the authenticator code).
   Departments → delete test departments that are now empty.
2. Wipe all activity and every employee account, keeping the roster (departments and
   employees) and the admin accounts that are left (with their authenticator set-up):

   ```powershell
   cd D:\APPS\CGP\backend
   ```

   ```powershell
   dotnet run -- clean-data
   ```

   This only reports what would go. When the numbers look right:

   ```powershell
   dotnet run -- clean-data --confirm
   ```

   Add `--all-accounts` only to remove the admin accounts too. Never add `--roster` here: it
   deletes every roster employee without an account.
   `clean-data` runs only with `ASPNETCORE_ENVIRONMENT=Development` in `backend/.env`.
3. Make the client's admin (they become admin as soon as they sign up):

   ```powershell
   dotnet run -- make-admin <EmployeeID>
   ```

   They sign up in the app, then sign in to the admin site, where they must set up the
   authenticator (TOTP) on first sign-in.

4. Testers: put them in the hidden **Testing** department. Hidden departments are left out of
   rankings, kudos and challenges for real employees. Add one to the roster with:

   ```powershell
   dotnet run -- add-employee <EmployeeID> <work email> "<Full Name>" Testing
   ```

   They then sign up in the app like anyone else (the code goes to that email).

## 5. Pre-launch settings (Railway → API → Variables)

- `LOG_CODES` = `false` (or remove it): sign-up codes must never appear in logs.
- SMTP variables set, so verification codes go out by email.
- Rotate every secret that was ever pasted into a chat or screenshot (email app password,
  Redis password, object-storage keys), update them in Railway, then redeploy.
