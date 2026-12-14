import { Controller, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import { SampleService } from './sample.service';

@ApiTags('workspaces')
@Controller('workspaces')
export class SampleController {
  constructor(private readonly sample: SampleService) {}

  /**
   * Creates a workspace full of sample data, with the caller as its director.
   * Each person gets one: asking again returns the same workspace.
   */
  @Post('sample')
  @HttpCode(200)
  create(@CurrentUser() user: AuthUser) {
    return this.sample.createFor(user.id);
  }
}
