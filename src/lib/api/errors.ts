// Erro da API com código estável (para o programa do cliente) e mensagem em português (para a pessoa).
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public headers: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
  }
}

export const notFound = (what: string) => new ApiError(404, "not_found", `${what} não existe ou esta chave não tem acesso.`);
export const invalid = (message: string) => new ApiError(400, "invalid_request", message);
