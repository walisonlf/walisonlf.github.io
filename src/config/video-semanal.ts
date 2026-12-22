/**
 * Vídeo curto da semana (reaproveita o vídeo semanal do LinkedIn).
 *
 * COMO PUBLICAR (1 minuto, custo zero):
 * 1. Suba o mesmo vídeo no YouTube (pode ser "não listado") — o LinkedIn não
 *    oferece embed público leve e estável para vídeo nativo.
 * 2. Cole abaixo o ID do YouTube (o trecho depois de "v=" ou de "youtu.be/"),
 *    o título e uma descrição curta do que o visitante vai ver.
 * 3. Commit na main: a seção aparece na home automaticamente.
 *
 * Enquanto `youtubeId` for null, a seção NÃO é renderizada (página intacta,
 * sem peso extra). Trocar o vídeo da semana = trocar estes três campos.
 */
export interface VideoSemanal {
  /** ID do vídeo no YouTube, ex.: 'dQw4w9WgXcQ'. null = seção oculta. */
  youtubeId: string | null;
  titulo: string;
  descricao: string;
  /** Link do post original no LinkedIn (opcional, exibido como referência). */
  urlLinkedIn: string | null;
  /** Data de publicação do vídeo (AAAA-MM-DD), exibida na seção. */
  dataPublicacao: string | null;
}

export const videoSemanal: VideoSemanal = {
  youtubeId: null,
  titulo: 'Vídeo da semana',
  descricao: '',
  urlLinkedIn: null,
  dataPublicacao: null,
};
