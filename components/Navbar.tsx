/*
 * File: components/Navbar.tsx
 * Author: Evgeny Kutepov
 * Edited by: Isaac Jenkins
 * Date: 2026-11-24
 * Description: An early top navigation bar from the first sprint, showing the Groomly
 * name and a label badge. It takes no input and has no state. It is not used
 * anywhere now: AppSidebar and AppHeader replaced it. The output, if it were
 * rendered, is a simple white header bar. It can be deleted once the team
 * agrees.
 */
const Navbar = () => {
  return (
    <header className="bg-white border-b border-slate-200">
      <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
        <h1 className="text-lg font-bold text-slate-900">Groomly</h1>
        <span className="text-xs font-semibold text-blue-700 bg-blue-100 px-3 py-1 rounded-full">Label</span>
      </div>
    </header>
  )
};

export default Navbar;