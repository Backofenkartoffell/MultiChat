"""Startet MultiChat unter Linux."""
import ablage
import installer

try:
    import server
except ablage.Unavailable as e:
    installer.message("Der Schlüsselbund ist gesperrt oder nicht erreichbar. Bitte entsperren und MultiChat neu starten.\n\n"
                      f"The keyring is locked or not available. Please unlock it and start MultiChat again.\n\n{e}", error=True)
    raise SystemExit(1)
server.main()
