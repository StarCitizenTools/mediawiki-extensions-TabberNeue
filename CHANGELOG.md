# Changelog

## [5.0.0](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v4.1.1...v5.0.0) (2027-01-02)


### ⚠ BREAKING CHANGES

* handlers of the untyped TabberNeueRenderLazyLoadedTab hook, which took ( &$innerContentHtml, $parser, $frame ), are no longer called. Implement TabberNeueRenderLazyLoadedTabHook instead.
* the TabberNeueRenderLazyLoadedTab hooks, typed and untyped, take a legacy Parser, so they now only run with the legacy parser. Under Parsoid, lazy-loaded tabs show the default placeholder, a link to their page.
* tab IDs change for labels with entities or with characters that HTML escapes, such as &, <, > and quotes, and for labels with runs of spaces or underscores. For example, tabber-Q&amp;A becomes tabber-Q&A, tabber-A&#160;:_B becomes tabber-A_:_B, and tabber-a__b becomes tabber-a_b. Links to those tabs need updating.
* TabberNeue now requires MediaWiki 1.47 or later. Wikis on MediaWiki 1.43 to 1.46 should stay on TabberNeue 4.x.

### Features

* add |--| for tabs inside a tab ([#434](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/434)) ([77e5185](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/77e518553152b3beb67ce4a1b24b41f2e4646927))
* edit subtabs in the VisualEditor dialog ([#437](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/437)) ([59ea354](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/59ea354b22ab0cd36108dccbb44a91bd110c6c43))
* edit the tabs of a tabber on the page in VisualEditor ([#441](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/441)) ([b5f0b33](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/b5f0b332772edce0c282c39ae4b9621013828119))
* let a tabber open on another tab with the default attribute ([#433](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/433)) ([1efef33](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/1efef33dc345074ada27aaab5b4ea7efde844cd4))
* render &lt;tabbertransclude&gt; natively in Parsoid ([#421](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/421)) ([fa2c901](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/fa2c90146db2ffade0f35e12ee9ee49a31b103bc))
* render tabbers natively in Parsoid ([#420](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/420)) ([ca78fbe](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/ca78fbe9c4588f43652495913b34ab1295c53f40))
* require MediaWiki 1.47 ([475ee17](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/475ee172deded8efa7cf51ec2079699d0d4c0300))
* run the lazy-loaded tab hook with Parsoid too ([#424](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/424)) ([51a4e2e](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/51a4e2ed84af60123792121646ad0eb44a450653))
* write tabs that were edited in Parsoid's HTML back as wikitext ([#439](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/439)) ([948b65f](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/948b65f2ef377ed20db4dbc3b51764d71915d30e))


### Bug Fixes

* anchor overflow arrows and fades to the tabber's own direction ([#407](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/407)) ([8c55ed2](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/8c55ed2afc09ba6964621c2eceb7ebd2fd6862c9))
* find the same subtabs in both parsers and the VisualEditor dialog ([#440](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/440)) ([66aaa8b](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/66aaa8b14c18b923764a29d80fb8b22090d557cd))
* refuse tab labels that the tabber syntax cannot hold ([#438](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/438)) ([714328b](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/714328be1fef191a91328fd671dca34bf0b18cf1))
* stop lists at the top of a tab being clipped ([#419](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/419)) ([672a13b](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/672a13b08b05190a24226c0d892ffef0bc49761b))

## [4.1.1](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v4.1.0...v4.1.1) (2026-11-12)


### Bug Fixes

* convert plain label text before a bare "&gt;" ([7222889](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/72228892b35aff285f889f247368375b90c00348))
* declare the mediawiki.api dependency ([67b70d5](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/67b70d5d02ec5870c079b3db9876fec5d11c2987))
* keep the active tab in view after the tabber is moved ([e2693f4](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/e2693f4fa89dfde09db4c748a9294648f96be541)), closes [#389](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/389)
* skip label variant conversion under Parsoid ([d2400a9](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/d2400a91188c6b2b4069f1724c3f1c56e7f178f7))
* skip plain label variant conversion when the parser skips it ([8a25557](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/8a2555714468eb2cb8113dd72476e46ab765ca41))
* stop a trackpad swipe from dragging an empty tab panel ([b10d898](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/b10d89812e4ba91cee10b5112f66c417c8f71f51))


### Performance Improvements

* handle resizes of visible tabbers together ([1320e9d](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/1320e9d1da06e4abb467c513be16887f648e45a1)), closes [#352](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/352)
* initialise all tabbers on a page together ([76768e2](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/76768e2ca0ba85d3e48dde5a2718145f8e559329)), closes [#352](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/352)


### Miscellaneous Chores

* let agents start their own dev environment with mwenv ([1ed2cd2](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/1ed2cd2c2b5f859b93d853948396379b04c94ff1))

## [4.1.0](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v4.0.2...v4.1.0) (2026-09-19)


### Features

* accept wrapper attributes in mw.ext.tabber.render ([fc2b503](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/fc2b503441943e2aa4ce73f6055803dbd6b18ab6)), closes [#341](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/341)


### Bug Fixes

* keep arrow keys inside a tab from moving the panel row ([c657b91](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/c657b91d775f2c75a106a5350ee006fda4410eb1)), closes [#356](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/356)
* scope the tab-switch view transition to the tabber section ([fed0aef](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/fed0aefbd45bbe8ac11a4e84f7765aa7212b3aed))


### Performance Improvements

* skip the parser for tab labels without wikitext markup ([157b55b](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/157b55b7526ec472de38992cc26071d036fcfca1))

## [4.0.2](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v4.0.1...v4.0.2) (2026-07-30)


### Bug Fixes

* correct overflow scrolling, indicator and arrow keys under RTL ([c1e91c8](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/c1e91c87ca6d06f3b1d79c158bb703806ed562a9))
* enlarge the overflow arrow hit target to 32px ([1718857](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/17188574d94c9857579d69881263e022a38efefd)), closes [#308](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/308)
* position the active-tab indicator correctly under RTL ([#334](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/334)) ([8bd659d](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/8bd659d5fbebb9dca4d2575b59cdcaf71a466838))
* reveal find-in-page matches in non-active tabs ([#333](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/333)) ([11bcbdf](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/11bcbdf337fadbbe723171920cfdb8080481241d))
* **security:** escape tab and panel ID attributes in Tabs template ([6913bb6](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/6913bb6ba788da9110a943edbaa581f43db0ec06))


### Miscellaneous Chores

* remove stale compat/compat eslint-disable directives ([fa80010](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/fa8001053c770a266d9c260849accd746f7ca994))

## [4.0.1](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v4.0.0...v4.0.1) (2026-06-30)


### Bug Fixes

* drop redundant "Try again" from VE Tabber validation errors ([786882c](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/786882cffff8d327152ea31176d9fc48c3321f6b))
* keep VisualEditor Tabber tabs with empty content ([bb9fc81](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/bb9fc81e4be86c14035da3c9279091d86c77d25b)), closes [#315](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/315)
* prevent VisualEditor Tabber dialog freeze on empty tab label ([d84e035](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/d84e0356918ca2225311ef7f5a254209cbccb22e)), closes [#314](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/314)
* recolour the VE Tabber icon for focus and selected states ([ddecce9](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/ddecce94ef078a933e0678f4f3e316c56b11ca0d))
* W3C-valid tab markup — &lt;div&gt; panels + aria-hidden indicator ([#309](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/309)) ([#321](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/321)) ([8050e04](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/8050e044b4f57c4ffe095042b700f344723a239f))

## [4.0.0](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v3.4.1...v4.0.0) (2026-06-05)


### ⚠ BREAKING CHANGES

* Bookmarked URL fragments pointing to tabs with multi-word labels may need updating.

### Features

* add typed TabberNeueRenderLazyLoadedTabHook with legacy deprecation ([ea514e5](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/ea514e5a4583e139ab8bb171c0ac88dd848b41c6))
* animate tab switches with View Transitions cross-fade + sliding indicator ([734755e](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/734755e73f1a85995976b987bfe0b2ac9be649d0))
* opt-in tab wrapping mode ([#307](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/307)) ([8645326](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/8645326c2909e31e337f535ed244b310be4c5a13))


### Bug Fixes

* sanitize tab IDs to match MW heading conventions ([5d8eaa8](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/5d8eaa8d4bad8ff0ff86be31da779aed9c889682))


### Miscellaneous Chores

* refresh package-lock.json ([f78beff](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/f78beff79d689a137696627335f989fc31ee04ca))

## [3.4.1](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v3.4.0...v3.4.1) (2026-03-18)


### Bug Fixes

* bypass wikitext round-trip in LuaLibrary to prevent delimiter injection ([31374b5](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/31374b581897fd6ba33380079ee7a90c8c0ff9c5)), closes [#274](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/274)
* prevent nested tabber clicks from triggering parent onSectionClick ([311ae26](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/311ae2655a2ba2612cd1509ce2de3c81f6f01f35)), closes [#252](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/252)
* resolve disrupted ordered and unordered lists in tab content ([7cac999](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/7cac9992dbedfe6a8ff5888087eb3171362eaca5)), closes [#253](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/253)

## [3.4.0](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v3.3.0...v3.4.0) (2026-03-12)


### Features

* implement full UI for Visual Editor dialogs ([30fcf2c](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/30fcf2cba9df229ddd703d743b979a4278b31ab4))


### Miscellaneous Chores

* add preflight scripts to composer and npm ([b31e475](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/b31e4754e14ce4626f919bed4d3ef11681d2a098))
* resolve PHPCS and Phan warnings ([3ac5e95](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/3ac5e95b0ddea701865c856d810f25a1906dc1d1))

## [3.3.0](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v3.2.0...v3.3.0) (2025-07-09)


### Features

* scroll to active tab if it is partly hidden by the overflow button ([62ffbc4](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/62ffbc4c03acbd7c10b3c1d2312eeedf786c4e1c))


### Bug Fixes

* do not update active tab during programmatic smooth scroll ([67e2904](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/67e290488b3479ae212e20ca7d064b1d617b12cc))
* only update URL hash on tab click ([7525622](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/752562244c0986339934507d9a1515ea8f135bf8)), closes [#245](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/245)
* tabs with url-encoded characters not being selected through url fragment ([b5dff8e](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/b5dff8ee7634427b8ad9a731973710f25bdda6cc))

## [3.2.0](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v3.1.2...v3.2.0) (2025-07-09)


### Features

* implement centralized data store for tabber instances ([0ef9dc6](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/0ef9dc63355320b97ccd3de3c5651bc6d6627433))
* sync active tab handling to tabpanel visibility ([039c8a1](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/039c8a15e422d552bb89b9c87318ead55f11c5a4))


### Bug Fixes

* avoid aria-hidden focus error message ([ee2ca88](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/ee2ca88f95a9234b651c068c94fd42bc27673302))
* reset tabpanel height when anchor inside is clicked ([cf93223](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/cf932237a1cfc868d27f24a00c126379e12303df)), closes [#240](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/240)

## [3.1.2](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v3.1.1...v3.1.2) (2025-06-29)


### Bug Fixes

* mimic MW heading ID for tab ID ([8122bb4](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/8122bb483fb5e250496cd232601e6f5372af54d8))

## [3.1.1](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v3.1.0...v3.1.1) (2025-06-27)


### Bug Fixes

* **security:** escape attributes in mustache templates ([4cdf217](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/4cdf217ef96da74a1503d1dd0bb0ed898fc2a612))

## [3.1.0](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v3.0.0...v3.1.0) (2025-06-26)


### Features

* add basic Scribunto library support ([d3fb52d](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/d3fb52dbf41b68b4a5e186962f759758fd79f6f4))


### Bug Fixes

* prevent Tabber buttons from submitting forms ([160fd11](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/160fd11a074d648ce3d8ae3adde30bf72b3c65fd))
* remove newline from HTML ([8ff8154](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/8ff81544e80bd8887929b16e24cd0e12f0f145df)), closes [#236](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/236)

## [3.0.0](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v2.7.4...v3.0.0) (2025-05-13)


### ⚠ BREAKING CHANGES

* The HTML structure has been changed. Make sure the purge the cache of the pages using Tabber. You can either purge all pages, or use the tracking category to do empty edits.
* bump MediaWiki requirements to 1.43

### Features

* add href attribute to tab for noscript support ([bc08504](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/bc08504ab9fdb6b95560cf83abc34fd75d78da59))
* handle duplicated tab label error gracefully ([baea2a6](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/baea2a6c7c5b026e6abccb5ff92b2cebc18e2bfe)), closes [#223](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/223)
* improve id extraction for parse tab names ([b144870](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/b14487055c78608b77a250c1509b27470795ed8f))
* improve transclusion handling and add server-side caching ([32e9b74](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/32e9b745362e2c99e261cdc8347ef5467711deae))
* rewrite Tabber parser tag implementations ([#230](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/230)) ([62ce0fc](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/62ce0fcdf32bd3cfa77f92ff6b940459a14315fa))
* trigger wikipage.content hook after loading transcluded content ([8403222](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/8403222da1983881b47df05d29c58e240d5b168a))
* use revision ID for fetching transclusion content ([37495f7](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/37495f7b62be11a034c96fcb3395c24281d6c396))


### Bug Fixes

* add missing i18n message key ([edead33](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/edead33ca9efe4e85340be770347712ef58a1fde))
* incorrect API abort implementation ([3cc4f4e](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/3cc4f4ea5b0f86e95264ed4ae86fc243efbc6c48))
* switch to the correct tab on page load ([cfbaa05](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/cfbaa05c8d54b52612dfcc823307847d63472e41))


### Build System

* bump MediaWiki requirements to 1.43 ([cdeddd3](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/cdeddd368d12ece42856d1fcee8a4b714c5a9396))

## [2.7.4](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v2.7.3...v2.7.4) (2025-01-27)


### Bug Fixes

* incorrect tabber id counts with nested tabbers ([#215](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/215)) ([2430ad0](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/2430ad02d26f3c5d8b11adbe5346b88565312cf9))
* tabs not being selected with fragments that contain unescaped html special chars ([#214](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/214)) ([3cc5948](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/3cc59485a16259110a8b6941503397bf5eea8e36))

## [2.7.3](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v2.7.2...v2.7.3) (2025-01-25)


### Bug Fixes

* double encoding of htmlspecialchars for plain text tab labels ([#212](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/212)) ([3dabdbc](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/3dabdbcbb842bf46021b66f0656b5d07969992a7))
* percent-encoded fragments not changing tab on load and the hashchange event not working ([#210](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/210)) ([b8c1e75](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/b8c1e75d736aa00e89e415e5ce2cf853dbed59ae))

## [2.7.2](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v2.7.1...v2.7.2) (2025-01-04)


### Bug Fixes

* drop unused mediawiki.Uri module ([55c7499](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/55c7499688b7685b33632a9e537e0448a8ce8d3c))
* incorrect empty return value for getTabData ([ec1dfe2](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/ec1dfe27a20b7de73b41223171c0a5a62663d345)), closes [#204](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/204)
* invalid Tabber HTML for TabberTransclude ([3b59751](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/3b597511a5369a972e66073cf5972f0eed365a32))
* TabberTransclude should add to Tabber count ([3bfa000](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/3bfa000dac4778b344379fdd11e227c90b54ef6e))
* unescaped XSS in TabberTransclude page name ([f229cab](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/f229cab099c69006e25d4bad3579954e481dc566))


### Miscellaneous Chores

* **dev-deps:** drop oojs since it is unused ([74ba94e](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/74ba94ec847057e249029b8abd0bb979a894c2ba))

## [2.7.1](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v2.7.0...v2.7.1) (2024-11-22)


### Features

* add support for custom attributes ([f553e95](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/f553e95d0a80747ba12b39c8472c66445968e6a0))


### Bug Fixes

* optional parameter $args declared before required parameter $frame is implicitly treated as a required parameter" ([#195](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/195)) ([422c60a](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/422c60a573df251e9d197fcc44fd09d1d4c59cb4))


### Miscellaneous Chores

* release 2.7.1 ([7866996](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/786699690cc5a268e7f4f01d31fc75ea26c1928f))

## [2.7.0](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v2.6.0...v2.7.0) (2024-11-19)


### Features

* allow id and class attributes to be set on Tabber ([d5f9e03](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/d5f9e03d470e7c090e4687e9915f5f925eedc990))
* drop Codex tabs ([2f82785](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/2f827857dc15448b608223e0864477cefeff93b4))


### Bug Fixes

* properly wrap text in paragraph if it is a wikitext link ([dc1d16c](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/dc1d16c2765ae2fc902a2a75e900109683a660f2))


### Miscellaneous Chores

* set installer-name for composer ([7cee4f4](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/7cee4f44eb4ca2d790465b234d18e0ebf1e0cd5c))

## [2.6.0](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v2.5.0...v2.6.0) (2024-11-16)


### Features

* add TabberNeueUseLegacyTabIds config option ([#184](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/184)) ([1b60511](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/1b60511ae701670eb279ee7991d9cfab14a2a80d))
* assign unique IDs to Tabber container ([de2ced5](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/de2ced5a363a39e3405575e7bfd53d20d59a8ad2))
* only add empty paragraph for wikitext list elements ([f24ddb5](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/f24ddb58eef800cec92d2d47500e5358a52e906d)), closes [#151](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/151)
* render all HTML server-side ([1e1d3de](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/1e1d3de9cd2f2832826efda2019048752b5dbc64))
* simplify implementation and drop hash usage ([56619bf](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/56619bf56f9b0ada30f299cf99ecdccb52e2dbe5))
* throw exception when duplicated label is found under legacy ID mode ([ab8e306](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/ab8e306fc6efc9707f391ac0a10cc191bad71cd3))
* use Codex CSS variable directly ([bd5738a](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/bd5738afe86615e913be0fe273b3af0e6b10e709))


### Bug Fixes

* drop unused variable ([f87c43e](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/f87c43e8e4465d8522cdfbf151dc46a85d0b9f49))
* fix various issues raised by code review ([9e8ac87](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/9e8ac878cc0b21ff0e4291ceeec851ad77ec6aa4))
* keep arrow button icon inside its parent ([#186](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/186)) ([201238c](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/201238ccd85a6bc5a3c8ce21a30d866609066b39))
* no need to apply hover:hover to active state ([70f632a](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/70f632a4db41953a983594b14dddd456f129fa0a))
* various issues found in code review ([1f75afc](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/1f75afc2174994fe9894c534d6276e2956394fed))


### Performance Improvements

* drop incorrect usage of rAF and do not set aria-hidden on tabpanels ([910f5c7](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/910f5c72f4ff422aec3d470059ba796f1cfedbb6))
* only call one instance of MediaWikiServices ([724e347](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/724e347ca10e4f452d250bdaffcd4d4d88b3d6f4))

## [2.5.0](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v2.4.0...v2.5.0) (2024-09-01)


### Features

* include Codex CSS variables in Tabber variables ([3d86ed5](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/3d86ed5baad2ce9d3186f48f9aecd2e216db1263))


### Bug Fixes

* ensure that the active tab is set before the tabber event is initialized ([#173](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/173)) ([795c76b](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/795c76b4bd8285650c860ddc0b6ff2aa3e7c1b23))

## [2.4.0](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v2.3.0...v2.4.0) (2024-07-17)


### Features

* add print styles ([2037cf3](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/2037cf38eb15e6aaace1a920e28e88ec55043e71))


### Bug Fixes

* incorrect conditions for shouldShowAnimation ([#165](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/165)) ([2f7e652](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/2f7e652e2808571f86ee1c32fbc1ed4266a0d8eb))

## [2.3.0](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v2.2.4...v2.3.0) (2024-07-03)


### Features

* change tab when URL hash matches one of the tabs ([421c42b](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/421c42b6f082ca3cc81d9a89db8490143ff8180b)), closes [#150](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/150)


### Bug Fixes

* prevent browser from scrolling to the tab before Tabber updates the aria attributes ([1e5ad65](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/1e5ad6592b822f945e2ab1756b396b9f0bdedf9d)), closes [#161](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/161)
* square brackets should be correctly rendered in tab names ([3bacdb7](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/3bacdb7c87b1076bd7e036c929ff91ee6edc2a86)), closes [#158](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/158)
* URL hash should be escaped when used as selector ([d453add](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/d453adde074fe9a465e0ed83f11f70c9b80bfde5))

## [2.2.4](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v2.2.3...v2.2.4) (2024-06-23)


### Bug Fixes

* escape new line character properly ([7e92502](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/7e92502c16c2635f8cdafe8d4fb78b2d6eaa70fe))

## [2.2.3](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v2.2.2...v2.2.3) (2024-06-23)


### Bug Fixes

* add new lines to parsed tab content to ensure content are parsed as expected ([f4f8b4b](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/f4f8b4bfcea876c5c6b3dc7ee40b4b06c9586a42)), closes [#151](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/151)
* attach resize observer properly to current active tabpanel ([72adfbc](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/72adfbc74ee9facac9c714fe2ce0844b61254edd))


### Performance Improvements

* only attach resize observer for active tabpanel when it is in viewport ([05e95d8](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/05e95d880daf76749e7ebdebb06b7a387a0d0f73))
* set active tab by hash on builder phase ([ee54cc1](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/ee54cc1bb3dd725990296d3f1a485e570cc33881))

## [2.2.2](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v2.2.1...v2.2.2) (2024-06-20)


### Bug Fixes

* make sure that init functions are run sequentially ([8a88a43](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/8a88a43d581ff1708aafeef61e7bd8bc45f3aa5d)), closes [#148](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/148)


### Performance Improvements

* merge activeTabpanel resize observer into the main resizeObserver ([35ffe55](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/35ffe555c07fd06439db5c7e161cd1214a65d6c0))
* only use one resizeObserver for header overflow ([a414d2d](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/a414d2df707e44c6ac629dcbd737b3c9bda4dc0d))

## [2.2.1](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v2.2.0...v2.2.1) (2024-06-06)


### Bug Fixes

* prepend tabber ID with prefix to avoid conflict with existing header ([d150b9e](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/d150b9e3e9cfb8f395556bbea50e6cd0addb0bad))
* refresh Tabber height when it comes into viewport ([8b39e9e](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/8b39e9e9702be1f9b977bf1a5a16358f577dfd2f)), closes [#137](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/137)
* use resizeObserver on active tabpanel instead ([0177715](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/0177715f2b043606ce1ee61631a4117188594966))

## [2.2.0](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v2.1.1...v2.2.0) (2024-06-02)


### Features

* add home and end key shortcuts on tablist ([ac27855](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/ac27855dec668cc05d45f6f9118f767461338a4b))
* add screen reader text to navigation button ([0904298](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/0904298948e7b7916699c156cc905ce262ab5229))


### Bug Fixes

* incorrect tab colors ([20e88b8](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/20e88b8b5a6dd1f4c91d7a0c2735316301c4dc19))
* set tabindex -1 on hidden tabs ([7e921a4](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/7e921a4a3a4b9f7d467b22272b477a06c638f04e))


### Miscellaneous Chores

* use starcitizentools as vendor in composer ([ceb719d](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/ceb719d83a0812c448cc12e13a9b5a7bf587a38e))

## [2.1.1](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v2.1.0...v2.1.1) (2024-05-27)


### Bug Fixes

* do not unobserve tabber ([def1134](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/def11349b1398abd2dc0fd516581c11b622631a3))
* do not use passive scroll event listener for tab header ([032aef7](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/032aef7989c956b2bec7744e64d4ef537b84792c))


### Performance Improvements

* detach event listeners when not needed ([2819ba8](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/2819ba83a9b333e7c07c3f2d1f02077dd747f018))

## [2.1.0](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/compare/v2.0.0...v2.1.0) (2024-05-25)


### Features

* add aria-selected support ([46596e4](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/46596e450f7ddfdcfcc308201e43762673b2efb3))
* add background fade to indicate scrollable tab header ([750dd27](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/750dd273be7d4cd1bf5e8e3441c1dd40d1aa85a5))
* add basic VE support for tabbertransclude tag ([d0be57a](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/d0be57a629119f06fc3fb9e90b2763ec499c353d))
* add basic VisualEditor support for tabber tags ([6165b06](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/6165b06f2860cb67bb70d8b680dcf4e43cac4e8a))
* add config to disable MD5 hash ([#6](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/6)) ([d44cbbf](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/d44cbbf6b97515005900a39b068b500dc003c8e6))
* add config to toggle Tabber animation and default to false ([122df77](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/122df779e712d8288d0373f697cf69dd0c491fb3))
* add experimental support of Codex ([89e90af](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/89e90af03495701f259c91b21e94da88674fbeb7))
* add hover and active states to the arrow buttons ([530cdfa](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/530cdfa1b83ac2b0e2e0fba157521e8e55165ba0))
* add HTTP status code to error message ([38a4730](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/38a47307d7efb2cbf8d9185e785e9f6979c2149e))
* add initial Parsoid support for the tabber tag ([3220bb8](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/3220bb8ef48523d1759d56f0051613201b097e32))
* add keyboard navigation to tabs ([bbde0ae](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/bbde0ae7bd1ca569192d6272cd0e65cc85653977))
* add langauge converter support ([874738d](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/874738db2a3b303dbe09aadf7789e1802d95c5e0))
* add link to documentation in VE context item ([5df6a0f](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/5df6a0f77264e57cd5ba004558e0edb61657feb0))
* add proper ARIA attributes to lazyloaded transclusions ([7504ce5](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/7504ce5cd233521b87dd4a4f263d603c9123521b))
* add scroll snap to section ([1ff78cd](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/1ff78cd0b2ad79074cbc7c192361505bb101b208))
* add support for nested tabbers in Codex ([#95](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/95)) ([7f75899](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/7f7589999582e56a1dcf0e5af02ba12e6223a17f))
* add Tabber icon in VisualEditor ([5410a14](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/5410a1496fc576939b9b591936ae30b3bbadfa4c))
* add tracking categories for pages using Tabber ([8fdead8](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/8fdead811e774271c3074ef331009aa4491d05be))
* add Vue component for tab content ([a4e5905](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/a4e59057bf4a11ba0c6495e2ae2fe234b94d3fac))
* allow for identical tab header ([#28](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/28)) ([52baab5](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/52baab566bd1cc951f9e5d692898985082587dec))
* allow nested Tabber to be shown in VE preview ([857f6f1](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/857f6f1f9f321813a885a32cd457d612a29bdc6d))
* allow tab content to be transclusions of other pages ([d8c3db4](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/d8c3db4e5935476e496d979fb01f775d3d3282e6))
* allow tab name to be parsed ([7b1c319](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/7b1c319e24af2e90f37d78c0aea4578ce5c26612)), closes [#35](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/35)
* append __NOEDITSECTION__ to tabber body before parsing ([#9](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/9)) ([3f689e0](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/3f689e0b28653bc3addfd8d32f68d907c6c46d19))
* avoid layout shift in init ([9162321](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/9162321c3c751ae6f897bf7394443a5e125c6b2d))
* bump requirement to &gt; MW 1.39 ([ebb1028](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/ebb10283dc6543c55dadfff7e67187975b349e9e))
* **core:** use data-title instead of title attribute for tab panel ([7b61ca6](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/7b61ca663e2e1f1b93d1430fcf1fb5394f730c06))
* do not animate indicator when scrolling ([e124e81](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/e124e8170a6915fd9e13367af983bae36952f9b6))
* do not run Tabber script if it is already activated ([3454f7b](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/3454f7b2ceba9d4246ec256632e0ace5a7c6d25f))
* do not set title attribute for tab panel ([6a40de7](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/6a40de7b37291f3a9c48785cf16a878b06844263))
* generate tab header in visual edit mode ([84273da](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/84273da412cbdd61c34ea7a41b72b1deb9812c59))
* highlight text inside tabber tags as wikitext in CodeMirror ([2d86edc](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/2d86edc3c1a90c1d1df734990c2f7c104e58b45f))
* improve handling of animation ([b4b66b8](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/b4b66b817210729027682886996fdffeac77c020))
* improve loading behavior before module is added ([1f44368](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/1f4436843f18718051d556ce415720cc2f3d245f))
* improve noscript support ([365777e](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/365777eae3034561d76c141eceee47899369b4f4))
* initial refactor into TabberNeue ([eb95645](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/eb9564509b8abf39068233867010e8e4713ec45b))
* only smooth scroll in viewport larger than tablet ([775d38e](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/775d38e36a8a4abbacbe49584ea4c43a42ab6069))
* reinitalize Tabber after VE edit ([cbf6ca0](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/cbf6ca0c1f87085aae5e652f0089812046a827c4))
* reinitialize Tabber after VE edit part 2 ([a29e3a2](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/a29e3a22c028ed8edd2baa495f2bcde9cbc5a761))
* replace loading message with animation ([893611e](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/893611e41d6f34b9e82405a2bca0823624a37ed4))
* rewrite Javascript implementation ([bb110c6](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/bb110c6d982f250c914818e6899272798ca0944d))
* scroll target hash tabber into view ([#62](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/62)) ([5b4f9ad](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/5b4f9adc15ed47f0dd7073ee9dbb09df53203fa4))
* separate indicator from active tab ([f1e0df2](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/f1e0df2112eb4e422beb3d606d4f337ff9ec525d))
* set animation to true as that bug has been resolved upstream ([947a47a](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/947a47af2e3a06b70e70ac9910d8fb7ebd5eebc1))
* trim spaces between title and content ([98c6f27](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/98c6f2753ad845a6b3d41624447927b8c3806375))
* tweak styles of tab header ([c045490](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/c045490a0182caa891a54b83e584b64ede60e90c))
* update French translation ([#23](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/23)) ([f610d66](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/f610d66385663df17092f694084f9f410bb620f5))
* update header buttons when scrolling without them ([#7](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/7)) ([5c40e1f](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/5c40e1fb05d1199e64938d1b517468bda1e6cf77))
* use button elements instead of div for header navigations ([6ad2464](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/6ad24645e914aaa03d611416cf01f2d4c96b8289))
* use clone element to get tab height when needed ([331b0be](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/331b0bea2b0f1be3eb4013617d67034a1b49042b))
* use CSS instead of __NOEDITSECTION__ to hide edit buttons ([69c6383](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/69c638330d02c303e1509192edcdc452bc787a13)), closes [#12](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/12)
* use recursiveTagParseFully to parse tab input ([66db3a4](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/66db3a4b8b07f89ae8bbfc9380784a787b327999))
* use replaceState instead of pushState on tab click ([1959fb2](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/1959fb2928caae04a5dfe710bf636c83e17cac08))
* use skeleton screen as transclude load animation ([a66f6e6](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/a66f6e604fea64434eb3e5f3f33ad91a978906c8))
* use Tabber count instead of MD5 as identifier ([09715dc](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/09715dcef69d0d3d06e2a737ecbfd3e66b2caed8))
* use the new HookContainer system ([007f194](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/007f1942dee806dbbecb91367684581e01021062))
* use the ResizeObserver api to detect content size changes ([2d4d412](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/2d4d4121fd77e6d6877cd44e6ce2d2907da1922e))
* use wikipage.content hook to init scripts ([5a27351](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/5a2735121f34a050d44b5ff2f565705bf828fed0))
* wrap tab content in &lt;p&gt; if there are no HTML elements ([a3212b6](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/a3212b6c2b62a12b6cc0ca68a380b9f3c6a6b91b))


### Bug Fixes

* add null check for $input ([51893d8](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/51893d8b9d740cdaf10b4c6fb2056dec2949776c))
* allow composer/installers in ci ([0e69def](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/0e69defa311b3510ea1521a4f8e66e21e2400816))
* always round scrollLeft ([99413c7](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/99413c7854212a2d738730d1194fb2f49371ebb5))
* Argument [#1](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/1) ($input) must be of type string, null given ([#112](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/112)) ([a6c61af](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/a6c61af08da11654fbac311f31be9c10109aef43))
* aria-hidden return string instead of boolean ([7c95e57](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/7c95e570a8ad8796e77879883b533e355218bf75))
* attach tabber--live class after tabber has finished init ([6d09429](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/6d09429849d43b36673519cc936aa288db567001))
* avoid using noscript as it is disallowed by VE ([0fbfefc](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/0fbfefcb879a8aeaf957e90ea714178db15060df))
* **ci:** fix incorrect directory in CI ([#75](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/75)) ([7f04013](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/7f04013085a2d80304849b978fc94bb472bf0b36))
* deprecate mobile target ([6e67dd2](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/6e67dd2abbde1c641b631e462d765c8a241e8926)), closes [#120](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/120)
* deprecate old RL class ([64cafa8](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/64cafa84f88dcc9933f2680c70ad03a383234a9a))
* disable Parsoid extension module support ([dc3cb20](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/dc3cb203a323700185464f592ced9ef166756223))
* DOMException caused by invalid selector ([#10](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/10)) ([9395d64](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/9395d641a980a1532503bc96226bdf4de428f3ed))
* fix var scope in VE scripts ([f8e3b75](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/f8e3b758b2b95754a302970a537bf8565f69331e))
* hide duplicate images generated by MobileFrontend ([047ba17](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/047ba17d1bb47d2c12eed6fde9602dae98ff4ff1)), closes [#2](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/2)
* incorrect aria attribute label ([b9eda4c](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/b9eda4c4e7fa0bfdae8b509a3ee65b9518b60ddf))
* incorrect character trimming for tab IDs ([5e4471d](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/5e4471d23f5f4241025776a659e577bb47388946))
* incorrect config name in readme ([3358e2e](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/3358e2e49c15d0ae8d3c0d2233221ea7983e717e))
* incorrect RL class name ([cfe539d](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/cfe539df906890c511d145ab68d2cc52bb50f661))
* incorrect selector for hiding tabpanel in init ([0a3b305](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/0a3b30504d5a038584a542aa597155a9457cdbe7))
* indicator should be visible for nested tabs ([62cb545](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/62cb54564290ac2ab6625d10f70a9b90ac1b743e))
* indicator should not expand header height ([1cb5cfb](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/1cb5cfb6c7b7a36c872033369edf85e64bd81fb2))
* jumping to a tabber when no hash specified ([#63](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/63)) ([787fede](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/787fede5320f022343b166f7449e64fc490eff9c))
* more accurate selector for duplicated MF images ([380d52e](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/380d52e24c5d050c4f047d66f20d64031da9c14d))
* one pixel offset on tab panels ([#47](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/47)) ([d70049f](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/d70049f67b7fd0743a81cefabe0aa9073be22d74))
* only resize section when it is the active panel ([5416652](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/54166529cbb5fb9cc6261107865cce7911562642))
* override default MW list styles ([5f856a1](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/5f856a1a73fa129d7c7c77b9c011be9bade3a4c1))
* panel should adjust to content height ([7762a0e](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/7762a0e9f4a3e5b5720c9bd95dace55676b54df9))
* PHP Notice: Uninitialized string offset: 0 ([#108](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/108)) ([9a795f2](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/9a795f2a74d1c989d93a4cc5fe5db249ce53fed9))
* recalculate height based on tab content ([2ee7bea](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/2ee7bea7e99c32c5dceb5c3aadbc06f9a059ff77))
* run script after document is ready ([#25](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/25)) ([e54a313](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/e54a313de48003b0979cabeb6811a0bcf28db574))
* stricter selector to prevent issues with nested Tabber ([342cc2a](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/342cc2aa857d9ff9d18df678593a1402bcfb62be))
* stricter selectors for activePanel selection ([0dc1b34](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/0dc1b34965d8e52b65bcc4b9902dc83a8c1de98c))
* tab panel going out of bound ([8ab7b83](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/8ab7b8330d15c1c15fef8d30d9aea2286dd7bd2f))
* typo in variable ([852256a](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/852256a75df644769ee0c092b63269b5ad86bd38))
* use data-title for tab panel ([#74](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/74)) ([18f278e](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/18f278e1ad149e688a9896b486b3b7df4625681c))


### Performance Improvements

* revert back to recursiveTagParse() ([#27](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/issues/27)) ([9535181](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/95351812613e04717f3ad7844cfcc67e4ede4d11))


### Miscellaneous Chores

* add missing release-please files ([09fe911](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/09fe911d5ce74945e6a6f6d6f2291a025c1c76df))
* ci cleanup ([cb1dbb2](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/cb1dbb239fbb7b998db398e68c7b2cf3b59eac37))
* **ci:** more robust linter ([dea3264](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/dea326423c0029e586eaef07a5e24b242f260fdd))
* re-generate package-lock.json ([8a71685](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/8a7168556a12b8805293ea0ed7a7b6a6d84c211d))
* refactor lint workflow and add release-please ([251c9b9](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/251c9b932c5cb3cc66e0a00f345771d3f317646f))
* set up dependabot ([0617ae5](https://github.com/StarCitizenTools/mediawiki-extensions-TabberNeue/commit/0617ae5d53f8ed9ae806ab7d39974a5e76894012))
