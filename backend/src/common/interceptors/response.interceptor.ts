import {
    Injectable,
    NestInterceptor,
    ExecutionContext,
    CallHandler,
    StreamableFile,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface Response<T> {
    statusCode: number;
    message: string;
    data: T;
    timestamp: string;
}

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, Response<T> | StreamableFile> {
    intercept(
        context: ExecutionContext,
        next: CallHandler,
    ): Observable<Response<T> | StreamableFile> {
        return next.handle().pipe(
            map((data) =>
                data instanceof StreamableFile
                    ? data
                    : {
                          statusCode: context.switchToHttp().getResponse().statusCode,
                          message: data?.message || 'Success',
                          data: data?.data !== undefined ? data.data : data,
                          timestamp: new Date().toISOString(),
                      },
            ),
        );
    }
}
