# v1.11.0

- Redesign the launcher's look, with a new home page, settings, updater and downloads menu
- Downloads menu now lets you pause, resume, cancel, or cancel everything, and shows why a download failed
- Game icons now show up across the launcher
- Fix installing a mod version removing older versions of that mod
- Fix progress bars lagging behind during downloads
- Fix the sidebar's downloads button being hard to click
- And more

# v1.10.2

- Fix macOS Updater window
- Add manage categories menu
- Add categories to versions downloads menu (like how games are currently seperated)
- Support for more hashes & compression formats
- Subfolder support for downloads
- Fix an issue with downloading versions & them installing even if the target folder was empty (only happened if it already existed, like if a download failed)
- Add support for downloading raw executables

# v1.10.1

- Allow selecting versions across multiple games to queue for download
- Add refresh login to account menu
- Add refreshing version manifest in settings menu

# v1.10.0

- Overhaul the updater system, allowing you to view the changelog, skip updates, and see detailed progress of the update while it's in process!
- Configs from newer versions of the launcher cannot be loaded on older versions now & handle configs better and safer
- Fix some issues with the custom data location & non custom data location
- Add a manage game popup (can see total storage usage, versions installed and uninstall the entire game and all of it's versions)
- When downloading new versions of the game, if you already have one installed but not registered in the launcher, it will import it rather than download it again
- Redesign the game downloads menu (where you download games, not the status of downloads)
- Add developer mode that shows extra information (right-click the library 3x)
- Fix XPS Dashboard button not working
- Move Berry Dash Leaderboards button to the Website Version (now it's a window)
- Add Berry Dash Chatroom & Geometry Rays Chatroom buttons
- Add integrated account support
- Redesign Settings Checkbox
- Add Restart & Reset Launcher, Delete download cache & invalid or unavailable games, and open app data folder (and custom app data folder if you use that) to settings
- Add a home page with recent launches tracking (tracking begins from this version on)
- Games page is now named Library
- Move showing games in sidebar to a dropdown arrow
- Improve handling of a lot of frontend events & major performance improvements
- And much more

# v1.9.3

- Fix queues over 2 downloads not working properly
- Update macOS icon to support macOS 15 and lower better
- And more

# v1.9.2

- Add a description to the launcher for platforms that support it
- Add a custom data storage location setting
- Improvements to the dropdown
- And more (mostly bugfixes)

# v1.9.1

- Fix macOS support for non .app executables (geometry rays only right now)
- Add dashboard button for XPS
- Fix wine command input box showing on linux even if wine support is disabled
- Fix notifications
- Fix some logic that may cause issues on linux with wine support
- Fix using bash on linux even if it doesn't exist rather than the system default shell
- Fix a typo "integerty" to "integrity"
- Fix some downloading logic & potential issues with revision updates
- Improve berry dash leaderboards with the berry mode
- Add loading text to berry dash leaderboards
- Re-add the "No games installed" & "No versions installed" text (was removed temp, couldn't port to new version handling system in time)
- Move away from using native dropdowns as that causes UI problems on non macOS systems to a custom system
- Set app category to games
- And more

# v1.9.0

- Massively improve codebase maintainability
- Use a popup for changelog & add a parsing system
- Add a new updater to the launcher (no more loader updates)
- Optimize executable & close on issue rather than ignore

# v1.8.1

- Fix download resuming
- Fix sorting issues
- Fix mod download request sending method
- Switch to a new settings config manager (version config is the same still)
- Rename "unix wine" to "linux wine"
- Optimize runtime performance
- Fix overscroll issues
- Remove debug logging for downloads
- Close downloads popup & notify on all downloads finished

# v1.8.0

- Fix outdated version page
- Improve remove version button from downloads
- Add built in mod manager for select games
- And more

# v1.7.0

- Add download pausing, canceling & resuming
- Add unzip status
- Optimizations
- And more

# v1.6.5

- Add dock status
- Fix issues with custom icons (non icon marketplace) for berry dash leaderboards

# v1.6.4

- Add verbose logging for downloads
- Add signature checking to requests

# v1.6.3

- Flip bird in leaderboards
- Update icon
- And more

# v1.6.2

- Add overlay & custom color support to Berry Dash Leaderboards
- Fix potential crashes

# v1.6.1

- Fix issues with leaderboards on windows
- Make logo look better on windows
- Fix a issue with opening folders causing problems if the folder doesn't exist rather than showing the correct non existant folder popup
- Tweaks to version download popup
- Fix windows topbar seperator not appearing if loading/failed to load
- Disable flags for reloading and more

# v1.6.0

- Minimum macOS version is now 13
- Make downloads a proper queue system, that you can remove and add to at any time
- Remove legacy button interaction option
- Fix "Download failed" state on downloads popup
- Add berry dash leaderboards
- Add name to games page title
- And a lot of internal changes/improvements

# v1.5.8

- Add categories to sidebar
- Use system popup for revision update / changelog
- Fix being able to do a revision update while downloads are in progress
- Fix a visual bug with downloading versions showing versions from other categories

# v1.5.7

- Fix a issue with categories having a weird property that may cause issues
- Show N/A for "Size on disk" stat if it is loading or can't load
- Make reinstall button change popup to downloads popup instead (previously just closed)
- Let the user approve revision updates before proceeding with update
- Misc fixes

# v1.5.6

- Set permissions properly when unzipping
- Make sure `__MACOSX` and `.DS_Store` don't get included

# v1.5.5

- Fix downloading multiple versions not working properly
- Add a reinstall button for manage menu
- Remove green & mint theme

# v1.5.4

- Changes to make eslint happy
- Fix a bug where when you switch game in sidebar the category doesn't unselect
- Fix a bug where categories aren't sorted properly
- Fix a bug where categories would show up even if there are 0 installs under it
- Fix games showing up that can't be installed on your operating system in download games button

# v1.5.3

- Make changelog for games copyable
- Track amount of downloads (starting today)

# v1.5.2

- Fix games page saying no games installed
- Make downloads popup close when finished
- Add a revision check

# v1.5.1

- Add wine support back for Linux
- Make window state presistent
- Add category support (Mainly for GDPS)
- Format date using system formatter
- Improve savefile

# v1.5.0

- Fix issues with installs/games content being weird sometimes, it is a lot better code wise and visually now
- Fix a memory leak that doesn't get cleared until the next download. Would take up to 400mb max. It will not use any more than the normal usage.
- Fix the "Game already open" thing not happening on linux
- Improve launch code and download code
- Heavily improve the uninstall code. It was very bad.
- Remove the manage button (can be shown with the show installs/launch/manage setting) and replace it with a right-click
- Change popup close button styles
- Use proper way of detecting when a user hovers for games/installs page
- Improve download versions/games button size

# v1.4.0

- Added mint theme
- Make it so you can select versions while downloads are active
- Fix a bug where you can press escape in a popup to get somewhere unintentional
- Move add/info buttons to be better placed
- Add changelog
- Change logo style

# v1.3.1

- Fix issues with text overflowing
- Fix tooltips for launch/installs button
- Show developer info if it isn't null rather than forced if it isn't official
- Move buttons down on y on installs/games page
- Add tooltips almost everywhere
- Adjust styles of info items and installs/games page

# v1.3.0

- Update react to fix the vulnerability with it
- Change the way checkboxes look to use the theme
- Make Game versions be in the correct order
- Add version number to settings page
- Change the way buttons look to use theme and be more consistent
- Fix inconsistencies with info item
- Fix issues with sidebar having a scrollbar and other issues
- Change where and how the downloads button is on the sidebar
- Add text by the logo
- Improve macOS drag areas
- Switch from using a hardcoded cut off value for game names to an automatic method

# v1.2.0

- Add themes (dark, red, green, blue, purple)
- Add version info buttons (installed date, release date, official/verified/developer info, size on disk, size when downloaded (zipped)
- Improvements to download menu (progress bar, eta, mb/s, mb downloaded / total)
- And more

Update seems small but it is quite big for a launcher update, not everything was said here so just look around the launcher

# v1.1.2

- Fix issue on windows where games were not able to launch
- Fix issues with linux by removing wine support (will be added back when stable)
- Improve launcher download manifest
- Add status for when its finishing after it has downloaded
- Add SHA512 validation for downloads

# v1.1.1

- Fixed being able to go back and download other games when viewing a game's installs and clicking the download versions button
- Added a option to show games always, even on settins page

# v1.1.0
- Added versions installed count and total available label
- Add verified/unverified/official label 
- Other changes
