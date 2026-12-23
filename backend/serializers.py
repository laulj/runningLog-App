from django.core import exceptions
from django.contrib.auth.password_validation import validate_password
from django.utils import timezone
from .dates import local_day_bounds
from .models import User, Strategy, Log, Lap
from rest_framework import serializers

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True, validators=[validate_password])
    confirmPassword = serializers.CharField(write_only=True, required=True)

    class Meta:
        model = User
        fields = ('username', 'password', 'confirmPassword', 'email', 'first_name', 'last_name')

    def validate(self, data):
         user = User(username = data.get('username'))
         
         # get the password from the data
         password = data.get('password')
         
         errors = dict() 
         try:
             # validate the password and catch the exception
             validate_password(password=password, user=user)
         
         # the exception raised here is different than serializers.ValidationError
         except exceptions.ValidationError as e:
             errors['password'] = list(e.messages)
         
         if errors:
             raise serializers.ValidationError(errors)
          
         return super(RegisterSerializer, self).validate(data)

    def create(self, validated_data):
        user = User.objects.create(username=validated_data['username'])
        if "email" in validated_data:
            user.email = validated_data['email']
        elif "first_name" in validated_data:
            user.first_name = validated_data['first_name']
        elif "last_name" in validated_data:
            user.last_name = validated_data['last_name']
        user.set_password(validated_data['password'])
        user.save()
        return user

class StrategySerializer(serializers.HyperlinkedModelSerializer):
    owner = serializers.ReadOnlyField(source='user.username')

    class Meta:
        model = Strategy
        fields = ['url', 'id', 'owner', 'name', 'description', 'date']

class LogSerializer(serializers.HyperlinkedModelSerializer):
    owner = serializers.ReadOnlyField(source='user.username')

    class Meta:
        model = Log
        fields = ['url', 'id', 'owner', 'strategy', 'duration', 'distance', 'note', 'date']

    # Filter Renderer HTML FORM fields at default APIBROWSER
    def get_fields(self):
        fields = super().get_fields()
        request = self.context['request']
        if request.user.is_authenticated:
            fields['strategy'].queryset = Strategy.objects.filter(user=request.user)
        else:
            fields['strategy'].queryset = Strategy.objects.none()
        return fields

    def validate(self, attrs):
        """
        Allow one run per strategy on each of the runner's calendar days.
        """
        if self.instance and 'date' not in attrs and 'strategy' not in attrs:
            return attrs

        strategy = attrs.get('strategy') or self.instance.strategy
        moment = attrs.get('date') or (self.instance.date if self.instance else timezone.now())
        day, start, end = local_day_bounds(moment, self.initial_data.get('date'))

        same_day = Log.objects.filter(strategy=strategy, date__gte=start, date__lt=end)
        if self.instance:
            same_day = same_day.exclude(pk=self.instance.pk)
        if same_day.exists():
            raise serializers.ValidationError({'date': [f'This strategy already has a run on {day}.']})
        return attrs

class LapSerializer(serializers.HyperlinkedModelSerializer):
    owner = serializers.ReadOnlyField(source='user.username')
    # Limited to the user's own logs in get_fields
    log = serializers.PrimaryKeyRelatedField(queryset=Log.objects.none())

    class Meta:
        model = Lap
        fields = ['url', 'id', 'owner', 'order', 'log', 'duration']

    # Filter Renderer HTML FORM fields at default APIBROWSER
    def get_fields(self):
        fields = super().get_fields()
        request = self.context['request']
        if request.user.is_authenticated:
            fields['log'].queryset = Log.objects.filter(user=request.user)
        else:
            fields['log'].queryset = Log.objects.none()
        return fields

    def validate(self, attrs):
        log = attrs.get('log') or self.instance.log
        order = attrs['order'] if 'order' in attrs else self.instance.order

        same_order = Lap.objects.filter(log=log, order=order)
        if self.instance:
            same_order = same_order.exclude(pk=self.instance.pk)
        if same_order.exists():
            raise serializers.ValidationError({'order': [f'This run already has a lap {order}.']})
        return attrs
