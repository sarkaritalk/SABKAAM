# RentSaathi Admin Design & Media setup

This is a preview-branch implementation. It adds a dedicated RentSaathi design/media panel without changing the SABKAAM Jobs dashboard or existing listing/search flows.

## What the panel manages

- Homepage hero desktop image and optional mobile-specific image.
- Hero kicker, title, subtitle and supporting paragraph.
- Category photos for property, vehicles, furniture, shops/business and equipment.
- Two optional homepage banner slots.
- Brand primary/accent colours and hero overlay strength.
- Draft editing in the panel followed by an explicit **Save & Publish changes** action.

Uploaded images are stored in the `rentsaathi-media` Supabase Storage bucket. Public visitors can read published media; only a signed-in account whose protected `profiles.role` is `admin` can upload or edit the settings row.

## Required backend setup

The website must use the same Supabase project that is configured in the RentSaathi Cloudflare Pages environment variables (`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`). Confirm the project reference in Cloudflare before running SQL. Do not use the unrelated Tanshu Online or other project.

This migration depends on the existing SABKAAM auth/profile schema and the `public.is_sabkaam_admin()` helper from migration `202611220002_authorization_hardening.sql`.

1. Confirm the RentSaathi preview environment points to the intended Supabase project and that migrations `202611220001_initial_schema.sql` and `202611220002_authorization_hardening.sql` (plus later existing schema migrations) have already been applied there.
2. Back up the database / review the target project.
3. Apply `supabase/migrations/202612180001_rentsaathi_design_media.sql` in that same project's SQL Editor or through the established migration workflow.
4. Verify the `rentsaathi_site_settings` table, `rentsaathi-media` bucket and the RLS policies exist.

Do not run the initial SABKAAM schema migration on an existing database. Do not apply this RentSaathi migration to an unverified project.

## Provision the first administrator

1. The intended administrator must first create/sign in to their account through the website.
2. In Supabase Authentication, independently verify the intended user's Auth UUID. Do not rely on an email or UUID supplied in chat.
3. In the SQL Editor of the verified RentSaathi Supabase project, run the following after replacing the placeholder with that verified UUID:

```sql
update public.profiles
set role = 'admin', updated_at = now()
where id = 'REPLACE_WITH_VERIFIED_AUTH_USER_UUID'::uuid;
```

4. Confirm exactly one intended row was updated. Keep admin access limited to trusted operators.

## How the admin opens

Open the RentSaathi preview, scroll to the bottom footer and choose **Admin login**. Sign in with the provisioned administrator account. The app checks the protected profile role before showing the panel. Ordinary customer/employer accounts are denied access.

## Publishing images

Choose Photo Library, upload each image in its slot, then choose **Save & Publish changes**. Supported image formats are JPG, PNG, WEBP and AVIF; maximum file size is 10 MB per image. Recommended sizes: hero desktop 1920×900 (16:9), hero mobile 1080×1350 (4:5), category images 1200×900 (4:3), banners 1600×700 (wide). Keep important text/logos out of the photo; the website renders its own editable text over the hero.

Removing an image from a slot currently removes its reference from the homepage settings; the old Storage object remains in the bucket and can be cleaned up by an administrator later.

## Preview and production

This implementation and migration are committed only to `feature/india-rental-marketplace`. Do not merge to `main` or apply to production until the preview deployment, login permissions, upload, public display, mobile layout and existing marketplace flows have all been checked.
