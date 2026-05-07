// FastAPI 错误响应中 detail 字段可能是字符串或 Pydantic 校验错误数组
export interface FastApiError {
  detail: string | { loc: string[]; msg: string; type: string }[]
}
