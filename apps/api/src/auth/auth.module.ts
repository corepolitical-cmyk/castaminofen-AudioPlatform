import { Module } from "@nestjs/common";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { JwtService } from "./jwt.service";
import { AccessTokenGuard } from "../common/guards/access-token.guard";
import { AccountEmailModule } from "../notifications/account-email.module";

@Module({
  imports: [AccountEmailModule],
  controllers: [AuthController],
  providers: [AuthService, JwtService, AccessTokenGuard],
  exports: [AuthService, AccessTokenGuard, JwtService],
})
export class AuthModule {}
