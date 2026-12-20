# Daily Huss

A mobile-first daily task check-in built with plain HTML, CSS, and JavaScript. Tasks are stored in the browser's local storage; no account or backend is needed.

## Run locally

Serve this folder with a static file server, then open its local URL. For example, run `python -m http.server` from the repository folder and visit `http://localhost:8000`. The quest pages fetch `quests.json`, so opening the HTML files directly with `file://` will not load quest data.

## Publish on GitHub Pages

1. Push the repository to GitHub.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Choose the `main` branch and `/ (root)` folder, then save.

GitHub Pages will publish the static app. Tasks stay in the local storage of each visitor's browser and are not synced across devices.

## Task behavior

User-created tasks earn 1 HUSS point when completed. Completing one removes it from the saved task list but keeps its checked card for the current page; unchecking it restores the task and refunds its point. The HUSS point balance is saved separately and survives refreshes.

The five daily Huss tasks each earn 15 points. Their checked state is saved in the browser, can be undone after a refresh (refunding the points), and resets each local calendar day. Completing all five earns up to 75 daily points.

## Quests

`quests.json` is the runtime quest catalog. Each quest defines a start node, nodes, choices, HUSS costs, optional level requirements, and a level reward. `Quest1.txt` is kept as the original draft; the JSON includes a short demo victory path so completion, levels, and sharing can be tested.

HUSS points are spent immediately and are never refunded when a quest is abandoned or restarted. Quest-run progress is only held in memory, so refreshing the adventure starts it over. Player level and completed quest records are permanent in that browser's local storage. The quest list can share a text summary of completed quests; records are not synced between devices.
