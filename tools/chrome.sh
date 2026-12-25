#!/bin/sh
# one long-lived headless Chrome for screenshots
exec "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --remote-debugging-port=9333 --user-data-dir="$1" --no-first-run --no-default-browser-check --use-angle=metal --enable-gpu --ignore-gpu-blocklist --allow-file-access-from-files --hide-scrollbars --mute-audio --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows about:blank
