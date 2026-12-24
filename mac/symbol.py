"""Symbol in der Menueleiste: gibt es auf dem Mac noch nicht. Ohne Symbol beendet das Schliessen MultiChat ganz."""


def available():
    return False


class Tray:
    def __init__(self, look, on_open, on_update, on_quit):
        pass

    def show(self, _form):
        pass

    def hide(self, _form):
        pass
