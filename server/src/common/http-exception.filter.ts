import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException
} from '@nestjs/common';
import { describeServerError } from '../errors.js';

interface HttpResponse {
  status(code: number): HttpResponse;
  json(body: unknown): void;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<HttpResponse>();
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();
      if (typeof payload === 'object' && payload !== null && 'message' in payload) {
        const message = payload.message;
        return response.status(status).json({
          error: Array.isArray(message) ? message.join(' ') : message
        });
      }
      const message = typeof payload === 'object' && payload !== null && 'error' in payload
        ? payload.error
        : typeof payload === 'string' ? payload : exception.message;
      return response.status(status).json({ error: Array.isArray(message) ? message.join(' ') : message });
    }

    const failure = describeServerError(exception);
    return response.status(failure.status).json({ error: failure.message });
  }
}
