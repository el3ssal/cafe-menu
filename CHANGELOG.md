# Changelog

All notable changes to this project are documented here, following
[Keep a Changelog](https://keepachangelog.com/). No releases have been
published yet.

## [Unreleased]
### Changed
- Moved the site to `docs/` for GitHub Pages (`main:/docs`); replaced the
  Tailwind Play CDN with static CSS and system fonts.
- Added an Arabic/English UI toggle with sheet `name_en`/`category_en`
  fallback to Arabic.
- Session cache now has a schema version and a 5-minute TTL; corrupted
  cache and malformed responses are handled with a retryable error.
- The cart is kept after opening WhatsApp and cleared only on user
  confirmation; the single confirmed public ordering number is used.
### Removed
- Undocumented display font, font shortcut/preview junk files, and the
  second phone number that was sitting in a code comment.
