import { CONTRACT_VERSION } from "@purza/shared";

// TODO(ag): delete this file when app/(marketing)/page.tsx takes over "/".
export default function Home() {
  return (
    <main>
      <h1>Purza</h1>
      <p>Scaffold is up. Contract v{CONTRACT_VERSION}.</p>
    </main>
  );
}
