# Health Nest Bardhaman

This is a modern Clinic Management Web App built with Next.js, Firebase, and Tailwind CSS.

## GitHub Sync Instructions

To push your project to GitHub at `https://github.com/ramij4190-a11y/healthnest.git`, please follow these steps in your terminal:

1. **Initialize Git (if not already done):**
   ```bash
   git init
   ```

2. **Add Remote Origin:**
   ```bash
   git remote add origin https://github.com/ramij4190-a11y/healthnest.git
   ```

3. **Stage All Files:**
   ```bash
   git add .
   ```

4. **Commit Changes:**
   ```bash
   git commit -m "Initial commit or project update"
   ```

5. **Push to Main Branch:**
   ```bash
   git branch -M main
   git push -u origin main
   ```

Note: You may be prompted for your GitHub credentials.

## Build Fixes Applied
I have addressed several issues that were causing deployment failures:
- Fixed missing `AlertDialogTrigger` imports in management table pages.
- Corrected unclosed `Card` tags in loading skeletons.
- Standardized imports across all dashboards.
