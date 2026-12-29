import { LinkButton } from '../parts/ui';

export const NotFound = ({ what = 'There is no page here' }: { what?: string }) => (
  <div className="mx-auto max-w-xl pt-20 text-center">
    <h1 className="text-5xl">{what}</h1>
    <p className="mt-5 text-lg text-quiet">The link may be old, or a letter is missing from it.</p>
    <div className="mt-8 flex flex-wrap justify-center gap-4"><LinkButton href="#/games">All games</LinkButton><LinkButton href="#/" look="plain">Home</LinkButton></div>
  </div>
);
