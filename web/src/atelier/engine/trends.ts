/** Arôme à poser : les champs que le moteur lit, sans le reste de l'API. */
export interface ShelfTrend {
  id: string;
  name: string;
  family: string;
  /** Type de produit principal Data/IA, pour choisir un emballage plausible. */
  productType?: string | null;
}
