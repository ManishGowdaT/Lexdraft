-- Add the CLIENT identity value without changing or rewriting existing users.
-- Public registration remains disabled until the authentication and ownership
-- phases add verification, session, and explicit ClientAccess enforcement.
ALTER TYPE "UserRole" ADD VALUE 'CLIENT';
