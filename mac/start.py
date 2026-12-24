"""Startet MultiChat unter macOS."""
import ablage
import installer

try:
    import server
except ablage.Unavailable as e:
    installer.message("MultiChat darf nicht auf den Schlüsselbund zugreifen. Bitte neu starten und den Zugriff erlauben.\n\n"
                      f"MultiChat is not allowed to use the keychain. Please start it again and allow access.\n\n({e})", error=True)
    raise SystemExit(1)
server.main()
