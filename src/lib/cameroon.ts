/** Regions and main cities of Cameroon (MASTER_SPEC §19). Values are stored as-is. */
export const CAMEROON_REGIONS = [
  { region: "Adamaoua", cities: ["Ngaoundéré", "Meiganga", "Tibati"] },
  { region: "Centre", cities: ["Yaoundé", "Mbalmayo", "Bafia", "Obala"] },
  { region: "Est", cities: ["Bertoua", "Batouri", "Abong-Mbang"] },
  { region: "Extrême-Nord", cities: ["Maroua", "Kousséri", "Mokolo"] },
  { region: "Littoral", cities: ["Douala", "Edéa", "Nkongsamba", "Loum"] },
  { region: "Nord", cities: ["Garoua", "Guider", "Pitoa"] },
  { region: "Nord-Ouest", cities: ["Bamenda", "Kumbo", "Wum"] },
  { region: "Ouest", cities: ["Bafoussam", "Dschang", "Foumban", "Mbouda"] },
  { region: "Sud", cities: ["Ebolowa", "Kribi", "Sangmélima"] },
  { region: "Sud-Ouest", cities: ["Buea", "Limbe", "Kumba", "Mamfe"] },
] as const;
