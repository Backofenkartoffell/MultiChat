# RPM fuer Fedora und openSUSE:
#   rpmbuild -bb --define "quelle $PWD" --define "fassung 2.1.0" linux/multichat.spec
Name:           multichat
Version:        %{fassung}
Release:        1
Summary:        Twitch, Kick, YouTube and TikTok chat in one window
License:        LicenseRef-Proprietary
URL:            https://github.com/Backofenkartoffell/MultiChat
BuildArch:      noarch
BuildRequires:  python3
Requires:       python3 >= 3.10
Requires:       (python3-gobject or python313-gobject or python312-gobject or python311-gobject)
# Dieselben Bibliotheken heissen bei openSUSE anders als bei Fedora
Requires:       (typelib-1_0-Gtk-3_0 if libzypp else gtk3)
Requires:       (typelib-1_0-WebKit2-4_1 if libzypp else webkit2gtk4.1)
Requires:       (typelib-1_0-Secret-1 if libzypp else libsecret)
Recommends:     polkit
Recommends:     gstreamer1-plugins-good
Recommends:     gstreamer1-plugins-bad-free
# H.264 fuer Twitch und Kick: erst Fedora, dann openSUSE. Was es nicht gibt, wird uebergangen.
Recommends:     gstreamer1-plugin-openh264
Recommends:     gstreamer-plugins-good
Recommends:     gstreamer-plugins-bad
Recommends:     gstreamer-plugins-libav

%description
Shows the chats of a streamer in one window and lets you write and
moderate on Twitch, Kick and YouTube.

%install
python3 %{quelle}/linux/pakete.py baum %{buildroot}%{_prefix} rpm

%files
%{_bindir}/multichat
%{_datadir}/multichat
%{_datadir}/applications/*.desktop
%{_datadir}/icons/hicolor/scalable/apps/*.svg
%{_datadir}/metainfo/*.xml
