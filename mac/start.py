"""Startet MultiChat unter macOS."""
import os

# Das eingepackte Python sucht die Zertifikate dort, wo python.org sie ablegt. Auf einem Mac ohne
# Python gibt es den Ordner nicht, dann scheitert jede https-Verbindung. Diese Liste gehoert zu macOS.
if os.path.exists("/etc/ssl/cert.pem"):
    os.environ.setdefault("SSL_CERT_FILE", "/etc/ssl/cert.pem")

import ablage
import installer

try:
    import server
except ablage.Unavailable as e:
    installer.message("MultiChat darf nicht auf den Schlüsselbund zugreifen. Bitte neu starten und den Zugriff erlauben.\n\n"
                      f"MultiChat is not allowed to use the keychain. Please start it again and allow access.\n\n({e})", error=True)
    raise SystemExit(1)
server.main()
