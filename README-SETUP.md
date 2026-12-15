# Animated GitHub profile cards

## Personalize
- Edit only `profile/config.json` for profile copy, tools, projects and links.
- Add your portrait as `profile/photo.jpg` (square or portrait works; it is cropped and converted to a 40×40 square mosaic).
- Add your email address to `email` and set the fourth link URL in `links[3]`; it is intentionally blank until you provide an address.

## Build locally
```bash
npm install
GITHUB_TOKEN=ghp_your_token npm run build
```
A fine-grained token with public profile/repository read access is sufficient. Without `GITHUB_TOKEN`, fetching exits successfully and the cards clearly label sample statistics. Never commit your token.

## Preview
```bash
npm run preview
```
Open http://localhost:4173. The preview displays every card in both themes.

## Publish
Commit the project, including `package-lock.json`, to your GitHub profile repository (`arman-mulla14/arman-mulla14`). The workflow refreshes the generated README and SVGs daily, manually, and when profile source files change. It does not push anything from your local build.
