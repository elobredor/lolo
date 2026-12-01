export interface PhotoAnalysis {
  species: 'perro' | 'gato' | 'otro'; urgency: 'critico' | 'urgente' | 'observacion'; description: string; tags: string[];
}
export const aiPhotoApi = {
  analyze: async (): Promise<PhotoAnalysis> => { throw new Error('El análisis de fotos está desactivado temporalmente. Completa el reporte manualmente.'); },
};
