# Daily Huss

A mobile-first daily task check-in built with plain HTML, CSS, and JavaScript. Tasks are stored in the browser's local storage; no account or backend is needed.

## Run locally

Open `index.html` in a browser, or serve this folder with any static file server.

## Publish on GitHub Pages

1. Push the repository to GitHub.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Choose the `main` branch and `/ (root)` folder, then save.

GitHub Pages will publish the static app. Tasks stay in the local storage of each visitor's browser and are not synced across devices.

## Task behavior

User-created tasks earn 1 HUSS point when completed. Completing one removes it from the saved task list but keeps its checked card for the current page; unchecking it restores the task and refunds its point. The HUSS point balance is saved separately and survives refreshes.

The five daily Huss tasks each earn 15 points. Their checked state is saved in the browser, can be undone after a refresh (refunding the points), and resets each local calendar day. Completing all five earns up to 75 daily points.
