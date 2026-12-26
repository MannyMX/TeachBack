# TeachBack on Lightsail

Use a fresh Ubuntu 24.04 instance with an attached static public IPv4. Check the AWS credit's applicable products and expiration before provisioning. Keep Render available during the cutover.

1. Allow HTTP and HTTPS on ports 80 and 443. Restrict SSH access to your own address or Lightsail browser SSH. Leave port 10000 private.
2. Connect to the instance and run these commands with the actual static address. Review both scripts before running the installer.

```bash
git clone https://github.com/MannyMX/TeachBack.git
cd TeachBack
sudo bash deploy/lightsail/install.sh YOUR_STATIC_IPV4
```

3. Enter a fresh Sarvam key and optionally a Groq key at the hidden prompts. Only the root-readable file `/etc/teachback/keys` stores these values. Keep them out of Git, shell history, launch scripts and chat. Certbot prompts for registration when needed.
4. Verify the public HTTPS address, `/healthz`, a new lesson, voice playback and note uploads. Run `sudo certbot renew --dry-run` and check the renewal timer before sharing the URL. IP certificates are short-lived. Keep the address attached and port 80 accessible for renewals.
5. The timer checks GitHub main every five minutes. It builds new revisions as an unprivileged user, runs the offline tests, restarts the single Gunicorn worker, then checks local health. Deployments reset in-memory sessions. Protect write access to main. Monitor disk usage because previous releases and failed builds stay on disk.

Use `sudo journalctl -u teachback-update -u teachback -n 60` to inspect startup and deployment problems. To pause automatic updates run `sudo systemctl disable --now teachback-update.timer`. Restart the timer with `sudo systemctl enable --now teachback-update.timer`. To rotate keys use `sudoedit /etc/teachback/keys` followed by `sudo systemctl restart teachback`.

For rollback use the existing Render address while investigating. Browser-saved learning paths are specific to the site address. When retiring the AWS setup, delete unused instances and release unattached static IPs to stop ongoing charges.
