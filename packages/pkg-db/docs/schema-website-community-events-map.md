# Website community and events storage map (slice S20)

> **Update:** the rule `rule:prisma:no-runtime-statutory-config` does not apply to this repository, so the "tax-blocked" tables and columns below are no longer blocked ([ADR 0010](../../../docs/adr/0010-odoo-shaped-tax-storage.md)). They are not yet ported; the text below is the historical record.

Slice S20 is the seventh family of the stack part 2. It ports the 17 addons of the website community and events family (blog, event website, event
tracks and booths, forum, e-learning slides and their sale, survey and forum bridges) that slices S6 to S8 deferred because their tier is 10 or above
(`website_blog` and `website_event` at 10, `website_event_booth`, `website_event_exhibitor`, `website_event_track`, `website_forum` and `website_slides` at 11,
seven addons at 12, `event_booth_sale` and `website_sale_slides` at 13, `website_event_booth_sale_exhibitor` at 15).
The slice stores data only. It does not publish pages, run a forum, grade a quiz, stream a track, sell a booth or compute karma, and a mapped field does
not establish import support or Odoo behavior parity.

Rules applied (user decisions, not reopened): every addon column on a table of another addon lives in a sidecar of the adding addon (ADR 0006);
new tables carry the exact Odoo table name through `@@map` (Q5) and keep their Prisma identifier; sidecars keep the Prisma model name as
the physical name; tax-linked tables and columns stay skipped (Q6).

## Evidence profile

- Source: `odoo-old` (Odoo 20), read with the Python AST. Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`.
- Scope: the 17 addons of family s20 in `families.json` (local workflow notes, not committed) (tiers 10 to 15).
- Not verified: no reference database was built; constraint names are not compared with a real Odoo catalog; none of these addons is in the
  reference profile.

## New tables (47)

Physical name is the Odoo table name (`@@map`). Column counts include `id` and the audit pair where the table has them.

| Odoo table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `blog_blog` | `BlogBlog` | website_blog (10) | 16 |
| `blog_post` | `BlogPost` | website_blog (10) | 27 |
| `blog_post_blog_tag_rel` | `BlogPostBlogTag` | website_blog (10) | 2 |
| `blog_tag` | `BlogTag` | website_blog (10) | 12 |
| `blog_tag_category` | `BlogTagCategory` | website_blog (10) | 4 |
| `event_allowed_track_tags_rel` | `EventAllowedTrackTags` | website_event_track (11) | 2 |
| `event_booth_registration` | `EventBoothRegistration` | event_booth_sale (13) | 9 |
| `event_quiz` | `EventQuiz` | website_event_track_quiz (12) | 7 |
| `event_quiz_answer` | `EventQuizAnswer` | website_event_track_quiz (12) | 9 |
| `event_quiz_question` | `EventQuizQuestion` | website_event_track_quiz (12) | 6 |
| `event_sponsor` | `EventSponsor` | website_event_exhibitor (11) | 21 |
| `event_sponsor_type` | `EventSponsorType` | website_event_exhibitor (11) | 6 |
| `event_track` | `EventTrack` | website_event_track (11) | 40 |
| `event_track_event_track_tag_rel` | `EventTrackEventTrackTag` | website_event_track (11) | 2 |
| `event_track_location` | `EventTrackLocation` | website_event_track (11) | 5 |
| `event_track_stage` | `EventTrackStage` | website_event_track (11) | 15 |
| `event_track_tag` | `EventTrackTag` | website_event_track (11) | 7 |
| `event_track_tag_category` | `EventTrackTagCategory` | website_event_track (11) | 5 |
| `event_track_tags_rel` | `EventTrackTags` | website_event_track (11) | 2 |
| `event_track_visitor` | `EventTrackVisitor` | website_event_track (11) | 8 |
| `forum_forum` | `ForumForum` | website_forum (11) | 57 |
| `forum_post` | `ForumPost` | website_forum (11) | 31 |
| `forum_post_comment` | `ForumPostComment` | website_forum (11) | 5 |
| `forum_post_follower_rel` | `ForumPostFollower` | website_forum (11) | 2 |
| `forum_post_reason` | `ForumPostReason` | website_forum (11) | 5 |
| `forum_post_res_users_rel` | `ForumPostResUsers` | website_forum (11) | 2 |
| `forum_post_vote` | `ForumPostVote` | website_forum (11) | 8 |
| `forum_tag` | `ForumTag` | website_forum (11) | 13 |
| `forum_tag_follower_rel` | `ForumTagFollower` | website_forum (11) | 2 |
| `forum_tag_rel` | `ForumPostTag` | website_forum (11) | 2 |
| `rel_slide_tag` | `RelSlideTag` | website_slides (11) | 2 |
| `rel_upload_groups` | `RelUploadGroups` | website_slides (11) | 2 |
| `res_groups_slide_channel_rel` | `ResGroupsSlideChannel` | website_slides (11) | 2 |
| `slide_answer` | `SlideAnswer` | website_slides (11) | 8 |
| `slide_channel` | `SlideChannel` | website_slides (11) | 50 |
| `slide_channel_partner` | `SlideChannelPartner` | website_slides (11) | 11 |
| `slide_channel_prerequisite_slide_channel_rel` | `SlideChannelPrerequisiteSlideChannel` | website_slides (11) | 2 |
| `slide_channel_tag` | `SlideChannelTag` | website_slides (11) | 8 |
| `slide_channel_tag_group` | `SlideChannelTagGroup` | website_slides (11) | 8 |
| `slide_channel_tag_rel` | `SlideChannelTagLink` | website_slides (11) | 2 |
| `slide_embed` | `SlideEmbed` | website_slides (11) | 6 |
| `slide_question` | `SlideQuestion` | website_slides (11) | 6 |
| `slide_slide` | `SlideSlide` | website_slides (11) | 43 |
| `slide_slide_partner` | `SlideSlidePartner` | website_slides (11) | 9 |
| `slide_slide_resource` | `SlideSlideResource` | website_slides (11) | 9 |
| `slide_tag` | `SlideTag` | website_slides (11) | 4 |
| `website_event_menu` | `WebsiteEventMenu` | website_event (10) | 13 |

## Sidecars (38, 67 columns)

Column counts exclude the key column. The physical table name is the model name.

| Owner table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `digest_digest` | `DigestDigestWebsiteSlides` | website_slides (11) | 2 |
| `event_booth` | `EventBoothEventBoothSale` | event_booth_sale (13) | 3 |
| `event_booth` | `EventBoothWebsiteEventBoothExhibitor` | website_event_booth_exhibitor (12) | 1 |
| `event_booth_category` | `EventBoothCategoryEventBoothSale` | event_booth_sale (13) | 2 |
| `event_booth_category` | `EventBoothCategoryWebsiteEventBoothExhibitor` | website_event_booth_exhibitor (12) | 3 |
| `event_booth_registration` | `EventBoothRegistrationWebsiteEventBoothSaleExhibitor` | website_event_booth_sale_exhibitor (15) | 5 |
| `event_event` | `EventEventWebsiteEvent` | website_event (10) | 9 |
| `event_event` | `EventEventWebsiteEventBooth` | website_event_booth (11) | 1 |
| `event_event` | `EventEventWebsiteEventExhibitor` | website_event_exhibitor (11) | 1 |
| `event_event` | `EventEventWebsiteEventTrack` | website_event_track (11) | 3 |
| `event_registration` | `EventRegistrationEventSale` | event_sale (12) | 2 |
| `event_registration` | `EventRegistrationWebsiteEvent` | website_event (10) | 1 |
| `event_track` | `EventTrackWebsiteEventTrackLive` | website_event_track_live (12) | 2 |
| `event_track` | `EventTrackWebsiteEventTrackQuiz` | website_event_track_quiz (12) | 1 |
| `event_track_visitor` | `EventTrackVisitorWebsiteEventTrackQuiz` | website_event_track_quiz (12) | 2 |
| `event_type` | `EventTypeWebsiteEvent` | website_event (10) | 2 |
| `event_type` | `EventTypeWebsiteEventBooth` | website_event_booth (11) | 1 |
| `event_type` | `EventTypeWebsiteEventExhibitor` | website_event_exhibitor (11) | 1 |
| `event_type` | `EventTypeWebsiteEventTrack` | website_event_track (11) | 2 |
| `event_type_booth` | `EventTypeBoothEventBoothSale` | event_booth_sale (13) | 1 |
| `forum_forum` | `ForumForumWebsiteSlidesForum` | website_slides_forum (12) | 1 |
| `hr_resume_line` | `HrResumeLineHrSkillsSlides` | hr_skills_slides (12) | 1 |
| `mail_activity` | `MailActivityWebsiteSlides` | website_slides (11) | 1 |
| `sale_order_line` | `SaleOrderLineEventBoothSale` | event_booth_sale (13) | 1 |
| `sale_order_line` | `SaleOrderLineEventSale` | event_sale (12) | 3 |
| `slide_channel` | `SlideChannelWebsiteSaleSlides` | website_sale_slides (13) | 1 |
| `slide_channel` | `SlideChannelWebsiteSlidesForum` | website_slides_forum (12) | 1 |
| `slide_channel` | `SlideChannelWebsiteSlidesSurvey` | website_slides_survey (12) | 1 |
| `slide_channel_partner` | `SlideChannelPartnerWebsiteSlidesSurvey` | website_slides_survey (12) | 1 |
| `slide_slide` | `SlideSlideWebsiteSlidesSurvey` | website_slides_survey (12) | 2 |
| `slide_slide_partner` | `SlideSlidePartnerWebsiteSlidesSurvey` | website_slides_survey (12) | 1 |
| `survey_user_input` | `SurveyUserInputWebsiteSlidesSurvey` | website_slides_survey (12) | 2 |
| `website` | `WebsiteWebsiteEventTrack` | website_event_track (11) | 1 |
| `website` | `WebsiteWebsiteForum` | website_forum (11) | 1 |
| `website` | `WebsiteWebsiteSlides` | website_slides (11) | 1 |
| `website_track` | `WebsiteTrackWebsiteBlog` | website_blog (10) | 1 |
| `website_track` | `WebsiteTrackWebsiteEvent` | website_event (10) | 1 |
| `website_track` | `WebsiteTrackWebsiteSlides` | website_slides (11) | 1 |

## Not ported

- Tax-blocked (Q6): none new in this family. No table or column of the family points at `account_tax`, `account_tax_group`,
  `account_fiscal_position*` or `account_tax_repartition_line`. The 20 blocked tables and 77 columns stay untouched.
- Report rows already stored by an existing model (8): `event_registration.state`, `utm_campaign_id`, `utm_medium_id`, `utm_source_id` (`event_sale`),
  `gamification_challenge.challenge_category` (`website_slides`, `website_forum`, selection values only), `hr_resume_line.course_type` and `duration` (`hr_skills_slides`).
- Report rows absent from the live capture (2): `event_event.website_published` (`website_event`) and `slide_slide.website_published` (`website_slides`), both related fields.
- Report rows that only redeclare an audit column (9): `create_uid`, `write_uid`, `create_date` and `write_date` of `blog_post`, `forum_post` and `forum_post_vote`.
  The audit pair is `created_at` and `updated_at` (DIFF.md S1).
- All 47 deferred tables are ported. The 87 website, SEO, publishing, cover and rating mixin columns that the live tables carry and no report row names are
  ported inline in the new tables (override `INLINE`).
- Cross-table CHECKs that span a sidecar column and a column of the owner table are not ported: `slide_channel._product_id_check` (`product_id`
  in the `website_sale_slides` sidecar), `slide_slide._check_survey_id` and `_check_certification_preview` (`survey_id` in the `website_slides_survey` sidecar).

## Credentials (ADR 0009)

No column of the family qualifies for the name rule (`propose_secrets.py`: 0 candidates). `slide_channel.access_token` is a lookup token for the course share link and stays plain (ADR 0009 decision 7).

## Indexes and constraints

- 107 new CHECKs: 18 closed selections, 83 `jsonb` object checks for translated columns and 6 copied from Odoo `models.Constraint`
  (`slide_channel` enroll policy, `slide_channel_partner.completion` 0 to 100, `slide_slide` html or url, `slide_slide_partner.vote` in -1, 0, 1 and
  two `slide_slide_resource` link rules).
- 10 unique keys: `event_booth_registration (sale_order_line_id, event_booth_id)`, `slide_channel_partner (channel_id, partner_id)`,
  `slide_slide_partner (slide_id, partner_id)`, `slide_tag (name)`, `event_track_tag (name)`, `blog_tag (name)`, `blog_tag_category (name)`,
  `forum_post_vote (post_id, user_id)`, `forum_tag (name, forum_id)` and `slide_channel.forum_id` (on the `website_slides_forum` sidecar).
- 1 composite index `forum_tag (forum_id, posts_count DESC)`.
- Not ported: the `@api.constrains` rules. No trigram index (Q4): no column of the family declares `index="trigram"`.
