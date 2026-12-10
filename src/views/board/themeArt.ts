import type { ComponentType } from 'react'
import type { ThemeId } from '../../settings/theme'
import { Theme } from '../../settings/theme'
import { BeachDecor, BeachIcons, BeachTopper } from './BeachDecor'
import { FourthDecor, FourthIcons, FourthTopper } from './FourthDecor'
import { HarvestDecor, HarvestIcons, HarvestTopper } from './HarvestDecor'
import { HolidayDecor, HolidayIcons, HolidayTopper } from './HolidayDecor'
import { NewYearDecor, NewYearIcons, NewYearTopper } from './NewYearDecor'

/**
 * A dressed theme's artwork: the stage, the side-panel icons, and the piece
 * that sits on the garland over the title.
 */
export interface ThemeArt {
  Decor: ComponentType
  Icons: ComponentType
  Topper: ComponentType
}

/** Each theme's artwork; Classic is undressed and puts the title above the board. */
export const THEME_ART: Record<ThemeId, ThemeArt | null> = {
  [Theme.CLASSIC]: null,
  [Theme.HOLIDAY]: {
    Decor: HolidayDecor,
    Icons: HolidayIcons,
    Topper: HolidayTopper,
  },
  [Theme.THANKSGIVING]: {
    Decor: HarvestDecor,
    Icons: HarvestIcons,
    Topper: HarvestTopper,
  },
  [Theme.NEW_YEAR]: {
    Decor: NewYearDecor,
    Icons: NewYearIcons,
    Topper: NewYearTopper,
  },
  [Theme.INDEPENDENCE_DAY]: {
    Decor: FourthDecor,
    Icons: FourthIcons,
    Topper: FourthTopper,
  },
  [Theme.BEACH]: { Decor: BeachDecor, Icons: BeachIcons, Topper: BeachTopper },
}
