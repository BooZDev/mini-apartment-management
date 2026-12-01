import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContractOccupant } from 'src/entities/contract-occupant.entity';
import { Occupant } from 'src/entities/occupant.entity';
import { OccupantRetentionService } from './occupant-retention.service';
import { OccupantsController } from './occupants.controller';
import { OccupantsService } from './occupants.service';

@Module({
  imports: [TypeOrmModule.forFeature([Occupant, ContractOccupant])],
  controllers: [OccupantsController],
  providers: [OccupantsService, OccupantRetentionService],
  exports: [OccupantsService, OccupantRetentionService],
})
export class OccupantsModule {}
