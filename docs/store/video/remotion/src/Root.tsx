import { Composition } from "remotion";
import { Square, SQUARE_TOTAL, StoreFilm, STORE_TOTAL, Vertical, VERTICAL_TOTAL } from "./Promo";
import { Showcase, SHOWCASE_TOTAL } from "./Showcase";
import { PromptMemoryVideo, TOTAL } from "./Video";

export const Root = () => (
  <>
    <Composition
      id="PromptMemory"
      component={PromptMemoryVideo}
      durationInFrames={TOTAL}
      fps={30}
      width={1920}
      height={1080}
    />
    <Composition
      id="Showcase"
      component={Showcase}
      durationInFrames={SHOWCASE_TOTAL}
      fps={30}
      width={1920}
      height={1080}
    />
    <Composition id="StoreFilm" component={StoreFilm} durationInFrames={STORE_TOTAL} fps={30} width={1920} height={1080} />
    <Composition id="Vertical" component={Vertical} durationInFrames={VERTICAL_TOTAL} fps={30} width={1080} height={1920} />
    <Composition id="Square" component={Square} durationInFrames={SQUARE_TOTAL} fps={30} width={1080} height={1080} />
  </>
);
